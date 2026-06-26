import { useState, useCallback } from "react";
import { UploadZone } from "@/components/UploadZone";
import { AnalysisResults } from "@/components/AnalysisResults";
import { SettingsPanel } from "@/components/SettingsPanel";
import { Shield, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePerlcriticSettings } from "@/hooks/usePerlcriticSettings";

export interface StaticFileResult {
  filename: string;
  perlcritic: Array<{
    severity: number;
    policy: string;
    description: string;
    line: number;
    column: number;
    filename: string;
  }>;
  perlcriticRaw: string;
}

export interface StaticAnalysisData {
  files: StaticFileResult[];
  totalFindings: number;
  uploadedFilename: string;
}

export interface SecurityFileResult {
  filename: string;
  aiReview: Array<{
    severity: "critical" | "high" | "medium" | "low" | "info";
    category: string;
    description: string;
    snippet?: string | null;
    recommendation: string;
    line?: number | null;
  }>;
  aiSummary: string;
}

export interface SecurityReviewData {
  files: SecurityFileResult[];
  totalFindings: number;
  uploadedFilename: string;
}

export default function Dashboard() {
  const { settings, setSeverity, toggleGroup, reset, disabledPolicies, activeGroupCount } =
    usePerlcriticSettings();

  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);

  const [staticData, setStaticData] = useState<StaticAnalysisData | null>(null);
  const [staticLoading, setStaticLoading] = useState(false);
  const [staticError, setStaticError] = useState<string | null>(null);

  const [securityData, setSecurityData] = useState<SecurityReviewData | null>(null);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);

  const isAnalyzing = staticLoading || securityLoading;
  const hasResults = staticData !== null || securityData !== null;

  const handleReset = () => {
    setUploadedFilename(null);
    setStaticData(null);
    setStaticLoading(false);
    setStaticError(null);
    setSecurityData(null);
    setSecurityLoading(false);
    setSecurityError(null);
  };

  const handleFileSelected = useCallback(
    async (file: File) => {
      setUploadedFilename(file.name);
      setStaticData(null);
      setStaticError(null);
      setSecurityData(null);
      setSecurityError(null);
      setStaticLoading(true);
      setSecurityLoading(true);

      const base = import.meta.env.BASE_URL;

      const fetchStatic = async () => {
        try {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("severity", String(settings.minSeverity));
          formData.append("disabledPolicies", JSON.stringify(disabledPolicies));

          const response = await fetch(`${base}api/analyze/static`, {
            method: "POST",
            body: formData,
          });
          if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || "Static analysis failed");
          }
          const data: StaticAnalysisData = await response.json();
          setStaticData(data);
        } catch (err: any) {
          setStaticError(err.message || "Static analysis failed");
        } finally {
          setStaticLoading(false);
        }
      };

      const fetchSecurity = async () => {
        try {
          const formData = new FormData();
          formData.append("file", file);
          const response = await fetch(`${base}api/analyze/security`, {
            method: "POST",
            body: formData,
          });
          if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || "Security review failed");
          }
          const data: SecurityReviewData = await response.json();
          setSecurityData(data);
        } catch (err: any) {
          setSecurityError(err.message || "Security review failed");
        } finally {
          setSecurityLoading(false);
        }
      };

      fetchStatic();
      fetchSecurity();
    },
    [settings, disabledPolicies]
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 h-16 flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="font-bold text-lg tracking-tight">Koha Plugin Analyzer</h1>
          <div className="ml-auto flex items-center gap-2">
            <SettingsPanel
              settings={settings}
              activeGroupCount={activeGroupCount}
              onSeverityChange={setSeverity}
              onToggleGroup={toggleGroup}
              onReset={reset}
            />
            {(hasResults || isAnalyzing) && (
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RefreshCw className="h-4 w-4 mr-2" />
                New Analysis
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {!uploadedFilename && (
          <div className="max-w-2xl mx-auto mt-12">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold mb-3 tracking-tight">Plugin Security Audit</h2>
              <p className="text-muted-foreground text-lg">
                Upload a Koha plugin to receive a comprehensive static analysis and AI security
                review.
              </p>
            </div>
            <UploadZone onFileSelected={handleFileSelected} />
          </div>
        )}

        {uploadedFilename && (
          <AnalysisResults
            uploadedFilename={uploadedFilename}
            staticData={staticData}
            staticLoading={staticLoading}
            staticError={staticError}
            securityData={securityData}
            securityLoading={securityLoading}
            securityError={securityError}
          />
        )}
      </main>
    </div>
  );
}
