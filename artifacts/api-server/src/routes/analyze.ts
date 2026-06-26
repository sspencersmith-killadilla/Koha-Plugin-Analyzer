import { Router } from "express";
import multer from "multer";
import path from "path";
import os from "os";
import fs from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import AdmZip from "adm-zip";
import { openai } from "@workspace/integrations-openai-ai-server";

const execFileAsync = promisify(execFile);

const router = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, os.tmpdir()),
    filename: (_req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${unique}-${file.originalname}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === ".pm" || ext === ".zip") {
      cb(null, true);
    } else {
      cb(new Error("Only .pm and .zip files are allowed"));
    }
  },
});

const PROFILE_PATH = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  "../../custom_perlcriticrc"
);

// Per-policy severity overrides used when building a dynamic profile
const POLICY_SEVERITIES: Record<string, number> = {
  "BuiltinFunctions::ProhibitSleepViaSelect": 4,
  "BuiltinFunctions::ProhibitStringyEval": 5,
  "InputOutput::ProhibitTwoArgOpen": 5,
  "InputOutput::RequireCheckedOpen": 4,
  "Miscellanea::ProhibitTies": 3,
  "Modules::RequireExplicitPackage": 4,
  "Modules::RequireVersionVar": 1,
  "RegularExpressions::ProhibitComplexRegexes": 2,
  "Subroutines::ProhibitExcessComplexity": 3,
  "TestingAndDebugging::ProhibitNoStrict": 5,
  "TestingAndDebugging::ProhibitNoWarnings": 4,
  "ValuesAndExpressions::ProhibitMagicNumbers": 1,
  "Variables::ProhibitUnusedVariables": 3,
  "Variables::RequireLexicalLoopIterators": 4,
};

function buildPerlcriticrc(minSeverity: number, disabledPolicies: string[]): string {
  let content = `# Auto-generated Perl::Critic profile\nseverity = ${minSeverity}\n\n`;
  for (const [policy, severity] of Object.entries(POLICY_SEVERITIES)) {
    if (!disabledPolicies.includes(policy)) {
      content += `[${policy}]\nseverity = ${severity}\n\n`;
    }
  }
  return content;
}

function writeTempProfile(minSeverity: number, disabledPolicies: string[]): string {
  const content = buildPerlcriticrc(minSeverity, disabledPolicies);
  const tmpPath = path.join(os.tmpdir(), `perlcriticrc-${Date.now()}-${process.pid}`);
  fs.writeFileSync(tmpPath, content, "utf-8");
  return tmpPath;
}

interface PerlCriticFinding {
  severity: number;
  policy: string;
  description: string;
  line: number;
  column: number;
  filename: string;
}

interface AiSecurityFinding {
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  description: string;
  snippet?: string | null;
  recommendation: string;
  line?: number | null;
}

interface FileAnalysis {
  filename: string;
  perlcritic: PerlCriticFinding[];
  aiReview: AiSecurityFinding[];
  aiSummary: string;
  perlcriticRaw: string;
}

// Safe zip extraction — validates every entry path stays within tempDir (zip-slip prevention)
function safeExtract(zip: AdmZip, tempDir: string): void {
  const realTempDir = fs.realpathSync(tempDir);
  const sep = path.sep;

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;

    // Normalize separators and strip leading slashes / parent traversal sequences
    const normalized = entry.entryName.replace(/\\/g, "/");
    const resolved = path.resolve(realTempDir, normalized);

    // Resolved path must be inside tempDir
    if (resolved !== realTempDir && !resolved.startsWith(realTempDir + sep)) {
      throw new Error(
        `Zip entry "${entry.entryName}" would extract outside the temp directory. Aborting.`
      );
    }

    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, entry.getData());
  }
}

function parsePerlCriticOutput(
  output: string,
  filename: string
): PerlCriticFinding[] {
  const findings: PerlCriticFinding[] = [];
  if (!output || output.trim() === "" || output.includes("source OK")) {
    return findings;
  }

  const lines = output.split("\n").filter((l) => l.trim());

  for (const line of lines) {
    const match = line.match(
      /^(.+?)\s+at\s+line\s+(\d+),\s+column\s+(\d+)\.\s+(.*?)\s*\(Severity:\s*(\d+)\)/
    );
    if (match) {
      findings.push({
        policy: match[1].trim(),
        line: parseInt(match[2], 10),
        column: parseInt(match[3], 10),
        description: match[4].trim(),
        severity: parseInt(match[5], 10),
        filename,
      });
      continue;
    }
    const altMatch = line.match(
      /^(.*?)\s+::\s+(.+?)\s+at\s+line\s+(\d+),\s+column\s+(\d+)/
    );
    if (altMatch) {
      findings.push({
        description: altMatch[1].trim(),
        policy: altMatch[2].trim(),
        line: parseInt(altMatch[3], 10),
        column: parseInt(altMatch[4], 10),
        severity: 3,
        filename,
      });
    }
  }
  return findings;
}

async function runPerlCritic(
  filePath: string,
  filename: string,
  customProfilePath?: string
): Promise<{ findings: PerlCriticFinding[]; raw: string }> {
  try {
    const resolvedProfile = customProfilePath ?? (fs.existsSync(PROFILE_PATH) ? PROFILE_PATH : null);
    const profileArg = resolvedProfile ? ["--profile", resolvedProfile] : [];

    const { stdout, stderr } = await execFileAsync(
      "perlcritic",
      [...profileArg, "--verbose", "%p at line %l, column %c. %m (Severity: %s)\n", filePath],
      { timeout: 30000 }
    );

    const rawOutput = stdout + stderr;
    return {
      findings: parsePerlCriticOutput(rawOutput, filename),
      raw: rawOutput || "source OK",
    };
  } catch (err: any) {
    const rawOutput = (err.stdout || "") + (err.stderr || "");
    if (rawOutput) {
      return {
        findings: parsePerlCriticOutput(rawOutput, filename),
        raw: rawOutput,
      };
    }
    return { findings: [], raw: `perlcritic error: ${err.message}` };
  }
}

async function runAiSecurityReview(
  code: string,
  filename: string
): Promise<{ findings: AiSecurityFinding[]; summary: string }> {
  const systemPrompt = `You are an expert Koha ILS security auditor specializing in Perl code review.
You analyze Koha plugin code for security vulnerabilities specific to the Koha library management system.

Focus on these Koha-specific vulnerability patterns:
1. SQL Injection via $dbh->prepare with string interpolation instead of placeholders
2. Missing C4::Auth checks (missing check_cookie_auth, checkauth, or C4::Auth->new)
3. Unsafe $cgi->param() values used directly in SQL or HTML output
4. Unchecked $borrowernumber or $patron access (privilege escalation)
5. Missing borrowernumber validation before accessing patron data
6. XSS via unchecked output to templates without HTML escaping
7. Path traversal in file operations
8. Unsafe use of system() or exec() with user input
9. Missing permission checks (missing Koha::Patron->can() or haspermission())
10. Insecure use of Koha::Token for CSRF validation

Return your analysis as a valid JSON object with this structure:
{
  "findings": [
    {
      "severity": "critical|high|medium|low|info",
      "category": "Category name",
      "description": "Detailed description of the security issue",
      "snippet": "relevant code snippet or null",
      "recommendation": "How to fix this",
      "line": line_number_or_null
    }
  ],
  "summary": "Overall security assessment in 2-3 sentences"
}

Be thorough but only report genuine security issues. If the code is secure, return empty findings with a positive summary.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Analyze this Koha plugin file (${filename}) for security vulnerabilities:\n\n\`\`\`perl\n${code}\n\`\`\``,
      },
    ],
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  try {
    const parsed = JSON.parse(content);
    return {
      findings: parsed.findings ?? [],
      summary: parsed.summary ?? "AI security review completed.",
    };
  } catch {
    return {
      findings: [],
      summary: "AI security review completed (unable to parse structured response).",
    };
  }
}

function extractPmFiles(
  uploadPath: string,
  originalName: string
): Array<{ filePath: string; filename: string; tempDir?: string }> {
  const ext = path.extname(originalName).toLowerCase();

  if (ext === ".pm") {
    return [{ filePath: uploadPath, filename: originalName }];
  }

  if (ext === ".zip") {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "koha-zip-"));
    const zip = new AdmZip(uploadPath);
    safeExtract(zip, tempDir);

    const pmFiles: Array<{ filePath: string; filename: string; tempDir?: string }> = [];

    function walkDir(dir: string) {
      const entries = fs.readdirSync(dir);
      for (const entry of entries) {
        const fullPath = path.join(dir, entry);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          walkDir(fullPath);
        } else if (entry.endsWith(".pm")) {
          pmFiles.push({
            filePath: fullPath,
            filename: path.relative(tempDir, fullPath),
            tempDir,
          });
        }
      }
    }

    walkDir(tempDir);
    return pmFiles;
  }

  return [];
}

// POST /analyze/static — perlcritic only (fast, ~1-3s)
// Accepts optional form fields: severity (1-5), disabledPolicies (JSON array of policy names)
router.post(
  "/analyze/static",
  upload.single("file"),
  async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded. Please upload a .pm or .zip file." });
      return;
    }

    const uploadedFilename = req.file.originalname;
    const uploadPath = req.file.path;
    let tempDirsToClean: string[] = [];
    let dynamicProfilePath: string | undefined;

    // Parse customization fields
    const rawSeverity = parseInt(String(req.body?.severity ?? ""), 10);
    const minSeverity = rawSeverity >= 1 && rawSeverity <= 5 ? rawSeverity : null;

    let disabledPolicies: string[] = [];
    try {
      const raw = req.body?.disabledPolicies;
      if (raw) disabledPolicies = JSON.parse(raw);
    } catch {}

    // If any customization was sent, generate a dynamic profile
    if (minSeverity !== null || disabledPolicies.length > 0) {
      dynamicProfilePath = writeTempProfile(minSeverity ?? 3, disabledPolicies);
    }

    try {
      const pmFiles = extractPmFiles(uploadPath, uploadedFilename);

      if (pmFiles.length === 0) {
        res.status(400).json({ error: "No .pm files found in the uploaded archive." });
        return;
      }

      for (const f of pmFiles) {
        if (f.tempDir && !tempDirsToClean.includes(f.tempDir)) {
          tempDirsToClean.push(f.tempDir);
        }
      }

      const fileResults = await Promise.all(
        pmFiles.map(async ({ filePath, filename }) => {
          const result = await runPerlCritic(filePath, filename, dynamicProfilePath);
          return { filename, perlcritic: result.findings, perlcriticRaw: result.raw };
        })
      );

      const totalFindings = fileResults.reduce((sum, f) => sum + f.perlcritic.length, 0);

      res.json({ files: fileResults, totalFindings, uploadedFilename });
    } catch (err: any) {
      console.error("Static analysis error:", err);
      res.status(500).json({ error: err.message ?? "Internal server error" });
    } finally {
      try { fs.unlinkSync(uploadPath); } catch {}
      if (dynamicProfilePath) { try { fs.unlinkSync(dynamicProfilePath); } catch {} }
      for (const dir of tempDirsToClean) {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
      }
    }
  }
);

// POST /analyze/security — AI review only (~5-15s)
router.post(
  "/analyze/security",
  upload.single("file"),
  async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded. Please upload a .pm or .zip file." });
      return;
    }

    const uploadedFilename = req.file.originalname;
    const uploadPath = req.file.path;
    let tempDirsToClean: string[] = [];

    try {
      const pmFiles = extractPmFiles(uploadPath, uploadedFilename);

      if (pmFiles.length === 0) {
        res.status(400).json({ error: "No .pm files found in the uploaded archive." });
        return;
      }

      for (const f of pmFiles) {
        if (f.tempDir && !tempDirsToClean.includes(f.tempDir)) {
          tempDirsToClean.push(f.tempDir);
        }
      }

      const fileResults = await Promise.all(
        pmFiles.map(async ({ filePath, filename }) => {
          const code = fs.readFileSync(filePath, "utf-8");
          const result = await runAiSecurityReview(code, filename);
          return { filename, aiReview: result.findings, aiSummary: result.summary };
        })
      );

      const totalFindings = fileResults.reduce((sum, f) => sum + f.aiReview.length, 0);

      res.json({ files: fileResults, totalFindings, uploadedFilename });
    } catch (err: any) {
      console.error("Security review error:", err);
      res.status(500).json({ error: err.message ?? "Internal server error" });
    } finally {
      try { fs.unlinkSync(uploadPath); } catch {}
      for (const dir of tempDirsToClean) {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
      }
    }
  }
);

// POST /analyze — combined endpoint (backwards compat)
router.post(
  "/analyze",
  upload.single("file"),
  async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded. Please upload a .pm or .zip file." });
      return;
    }

    const uploadedFilename = req.file.originalname;
    const uploadPath = req.file.path;
    let tempDirsToClean: string[] = [];

    try {
      const pmFiles = extractPmFiles(uploadPath, uploadedFilename);

      if (pmFiles.length === 0) {
        res.status(400).json({ error: "No .pm files found in the uploaded archive." });
        return;
      }

      for (const f of pmFiles) {
        if (f.tempDir && !tempDirsToClean.includes(f.tempDir)) {
          tempDirsToClean.push(f.tempDir);
        }
      }

      const fileResults = await Promise.all(
        pmFiles.map(async ({ filePath, filename }): Promise<FileAnalysis> => {
          const code = fs.readFileSync(filePath, "utf-8");
          const [perlcriticResult, aiResult] = await Promise.all([
            runPerlCritic(filePath, filename),
            runAiSecurityReview(code, filename),
          ]);
          return {
            filename,
            perlcritic: perlcriticResult.findings,
            aiReview: aiResult.findings,
            aiSummary: aiResult.summary,
            perlcriticRaw: perlcriticResult.raw,
          };
        })
      );

      const totalPerlcriticFindings = fileResults.reduce((sum, f) => sum + f.perlcritic.length, 0);
      const totalAiFindings = fileResults.reduce((sum, f) => sum + f.aiReview.length, 0);

      res.json({ files: fileResults, totalPerlcriticFindings, totalAiFindings, uploadedFilename });
    } catch (err: any) {
      console.error("Analysis error:", err);
      res.status(500).json({ error: err.message ?? "Internal server error" });
    } finally {
      try { fs.unlinkSync(uploadPath); } catch {}
      for (const dir of tempDirsToClean) {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
      }
    }
  }
);

export default router;
