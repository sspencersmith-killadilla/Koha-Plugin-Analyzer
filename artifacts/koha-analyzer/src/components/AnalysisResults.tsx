import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FileCode,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  ChevronDown,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type {
  StaticAnalysisData,
  StaticFileResult,
  SecurityReviewData,
  SecurityFileResult,
} from "@/pages/Dashboard";

interface AnalysisResultsProps {
  uploadedFilename: string;
  staticData: StaticAnalysisData | null;
  staticLoading: boolean;
  staticError: string | null;
  securityData: SecurityReviewData | null;
  securityLoading: boolean;
  securityError: string | null;
}

export function AnalysisResults({
  uploadedFilename,
  staticData,
  staticLoading,
  staticError,
  securityData,
  securityLoading,
  securityError,
}: AnalysisResultsProps) {
  // Collect all unique filenames across both results
  const filenames = Array.from(
    new Set([
      ...(staticData?.files.map((f) => f.filename) ?? []),
      ...(securityData?.files.map((f) => f.filename) ?? []),
    ])
  );

  const showSummaryBar = staticData || securityData;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Summary bar */}
      <Card className="bg-card">
        <CardContent className="flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-lg">
              <FileCode className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">{uploadedFilename}</h2>
              <p className="text-sm text-muted-foreground">
                {filenames.length > 0
                  ? `${filenames.length} file${filenames.length !== 1 ? "s" : ""} analyzed`
                  : "Analyzing..."}
              </p>
            </div>
          </div>
          {showSummaryBar && (
            <div className="flex items-center gap-3 flex-wrap justify-end">
              {staticData && (
                <Badge
                  variant={staticData.totalFindings > 0 ? "destructive" : "secondary"}
                  className="text-sm py-1"
                >
                  <AlertTriangle className="w-4 h-4 mr-1" />
                  {staticData.totalFindings} Perlcritic Violation{staticData.totalFindings !== 1 ? "s" : ""}
                </Badge>
              )}
              {staticLoading && !staticData && (
                <Badge variant="outline" className="text-sm py-1 text-muted-foreground">
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Running perlcritic...
                </Badge>
              )}
              {securityData && (
                <Badge
                  variant={securityData.totalFindings > 0 ? "destructive" : "secondary"}
                  className="text-sm py-1"
                >
                  <ShieldAlert className="w-4 h-4 mr-1" />
                  {securityData.totalFindings} Security Finding{securityData.totalFindings !== 1 ? "s" : ""}
                </Badge>
              )}
              {securityLoading && !securityData && (
                <Badge variant="outline" className="text-sm py-1 text-muted-foreground">
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Running AI review...
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-file results — show as soon as we have a filename from either source */}
      {(staticLoading || securityLoading || filenames.length > 0) && (
        <div className="space-y-8">
          {/* While loading but no filenames yet, show a placeholder row */}
          {filenames.length === 0 && (staticLoading || securityLoading) && (
            <FilePanels
              filename=""
              staticFile={null}
              staticLoading={staticLoading}
              staticError={staticError}
              securityFile={null}
              securityLoading={securityLoading}
              securityError={securityError}
              isPlaceholder
            />
          )}

          {filenames.map((filename) => {
            const staticFile = staticData?.files.find((f) => f.filename === filename) ?? null;
            const securityFile = securityData?.files.find((f) => f.filename === filename) ?? null;
            return (
              <FilePanels
                key={filename}
                filename={filename}
                staticFile={staticFile}
                staticLoading={staticLoading && !staticData}
                staticError={staticError}
                securityFile={securityFile}
                securityLoading={securityLoading && !securityData}
                securityError={securityError}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

interface FilePanelsProps {
  filename: string;
  staticFile: StaticFileResult | null;
  staticLoading: boolean;
  staticError: string | null;
  securityFile: SecurityFileResult | null;
  securityLoading: boolean;
  securityError: string | null;
  isPlaceholder?: boolean;
}

function FilePanels({
  filename,
  staticFile,
  staticLoading,
  staticError,
  securityFile,
  securityLoading,
  securityError,
  isPlaceholder = false,
}: FilePanelsProps) {
  const [rawOpen, setRawOpen] = useState(false);

  const severityColors: Record<number, string> = {
    5: "bg-red-500 text-white",
    4: "bg-orange-500 text-white",
    3: "bg-yellow-500 text-black",
    2: "bg-blue-500 text-white",
    1: "bg-gray-500 text-white",
  };

  const aiSeverityColors: Record<string, string> = {
    critical: "bg-red-600 text-white",
    high: "bg-orange-600 text-white",
    medium: "bg-yellow-600 text-black",
    low: "bg-blue-600 text-white",
    info: "bg-gray-600 text-white",
  };

  return (
    <Card className="overflow-hidden border-border/50">
      {!isPlaceholder && (
        <CardHeader className="bg-secondary/50 border-b pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-mono">
            <FileCode className="w-4 h-4 text-muted-foreground" />
            {filename}
          </CardTitle>
        </CardHeader>
      )}
      <CardContent className="p-0">
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">

          {/* Static Analysis Panel */}
          <div className="p-6 space-y-4 bg-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-muted-foreground" />
                Static Analysis
              </h3>
              <Badge variant="outline" className="font-mono text-xs">Perl::Critic</Badge>
            </div>

            {staticLoading && !staticFile && !staticError && (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            )}

            {staticError && !staticFile && (
              <div className="flex items-start gap-2 text-destructive bg-destructive/10 p-4 rounded-md">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="text-sm">{staticError}</span>
              </div>
            )}

            {staticFile && (
              <>
                {staticFile.perlcritic.length === 0 ? (
                  <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 p-4 rounded-md">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-medium">No static analysis issues found</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {staticFile.perlcritic
                      .slice()
                      .sort((a, b) => b.severity - a.severity)
                      .map((finding, idx) => (
                        <div key={idx} className="border rounded-md p-3 text-sm">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div className="font-mono text-xs font-semibold break-all text-primary">
                              {finding.policy}
                            </div>
                            <Badge className={`${severityColors[finding.severity]} shrink-0 rounded-sm`}>
                              Sev {finding.severity}
                            </Badge>
                          </div>
                          <p className="text-foreground mb-2">{finding.description}</p>
                          <div className="text-xs text-muted-foreground font-mono bg-muted px-2 py-1 rounded w-fit">
                            Line {finding.line}:{finding.column}
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                <Collapsible open={rawOpen} onOpenChange={setRawOpen} className="pt-4 mt-4 border-t">
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="w-full justify-between">
                      View Raw Output
                      <ChevronDown className={`w-4 h-4 transition-transform ${rawOpen ? "rotate-180" : ""}`} />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-2">
                    <pre className="bg-zinc-950 text-zinc-50 p-4 rounded-md overflow-x-auto text-xs font-mono">
                      {staticFile.perlcriticRaw || "No raw output available."}
                    </pre>
                  </CollapsibleContent>
                </Collapsible>
              </>
            )}
          </div>

          {/* AI Security Review Panel */}
          <div className="p-6 space-y-4 bg-card/50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-muted-foreground" />
                Security Review
              </h3>
              <Badge variant="outline" className="font-mono text-xs text-primary border-primary/20">
                AI Audit
              </Badge>
            </div>

            {securityLoading && !securityFile && !securityError && (
              <div className="space-y-4">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <p className="text-xs text-muted-foreground text-center animate-pulse pt-2">
                  AI security review in progress...
                </p>
              </div>
            )}

            {securityError && !securityFile && (
              <div className="flex items-start gap-2 text-destructive bg-destructive/10 p-4 rounded-md">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="text-sm">{securityError}</span>
              </div>
            )}

            {securityFile && (
              <>
                <div className="bg-primary/5 border border-primary/10 rounded-md p-4 mb-6">
                  <p className="text-sm text-foreground leading-relaxed">{securityFile.aiSummary}</p>
                </div>

                {securityFile.aiReview.length === 0 ? (
                  <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 p-4 rounded-md">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-medium">No security vulnerabilities detected</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {securityFile.aiReview.map((finding, idx) => (
                      <div key={idx} className="border bg-card rounded-md p-4 text-sm shadow-sm">
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div className="font-semibold text-foreground">{finding.category}</div>
                          <Badge
                            className={`${aiSeverityColors[finding.severity]} shrink-0 uppercase tracking-wider text-[10px]`}
                          >
                            {finding.severity}
                          </Badge>
                        </div>

                        <p className="text-muted-foreground mb-3 leading-relaxed">
                          {finding.description}
                        </p>

                        {finding.snippet && (
                          <div className="mb-3 rounded-md overflow-hidden border border-zinc-200 dark:border-zinc-800">
                            <div className="bg-zinc-100 dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800 flex justify-between">
                              <span>Snippet</span>
                              {finding.line && <span>Line {finding.line}</span>}
                            </div>
                            <pre className="bg-zinc-950 text-zinc-50 p-3 overflow-x-auto text-xs font-mono">
                              {finding.snippet}
                            </pre>
                          </div>
                        )}

                        <div className="bg-secondary p-3 rounded-md border border-border/50">
                          <span className="font-semibold text-xs uppercase tracking-wide text-muted-foreground block mb-1">
                            Recommendation
                          </span>
                          <p className="text-foreground">{finding.recommendation}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
