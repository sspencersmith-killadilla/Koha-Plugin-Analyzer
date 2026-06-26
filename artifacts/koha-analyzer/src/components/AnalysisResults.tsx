import { AnalysisResult, FileAnalysis } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileCode, AlertTriangle, ShieldAlert, CheckCircle2, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export function AnalysisResults({ result }: { result: AnalysisResult }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Card className="bg-card">
        <CardContent className="flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-lg">
              <FileCode className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">{result.uploadedFilename}</h2>
              <p className="text-sm text-muted-foreground">
                {result.files.length} file{result.files.length !== 1 ? 's' : ''} analyzed
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={result.totalPerlcriticFindings > 0 ? "destructive" : "secondary"} className="text-sm py-1">
              <AlertTriangle className="w-4 h-4 mr-1" />
              {result.totalPerlcriticFindings} Perlcritic Violations
            </Badge>
            <Badge variant={result.totalAiFindings > 0 ? "destructive" : "secondary"} className="text-sm py-1">
              <ShieldAlert className="w-4 h-4 mr-1" />
              {result.totalAiFindings} Security Findings
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-8">
        {result.files.map((file, i) => (
          <FileResult key={i} file={file} />
        ))}
      </div>
    </div>
  );
}

function FileResult({ file }: { file: FileAnalysis }) {
  const [isOpen, setIsOpen] = useState(false);

  const severityColors: Record<number, string> = {
    5: "bg-red-500 text-white",
    4: "bg-orange-500 text-white",
    3: "bg-yellow-500 text-black",
    2: "bg-blue-500 text-white",
    1: "bg-gray-500 text-white"
  };

  const aiSeverityColors: Record<string, string> = {
    critical: "bg-red-600 text-white",
    high: "bg-orange-600 text-white",
    medium: "bg-yellow-600 text-black",
    low: "bg-blue-600 text-white",
    info: "bg-gray-600 text-white"
  };

  return (
    <Card className="overflow-hidden border-border/50">
      <CardHeader className="bg-secondary/50 border-b pb-4">
        <CardTitle className="flex items-center gap-2 text-base font-mono">
          <FileCode className="w-4 h-4 text-muted-foreground" />
          {file.filename}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
          
          {/* Perlcritic Panel */}
          <div className="p-6 space-y-4 bg-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-muted-foreground" />
                Static Analysis
              </h3>
              <Badge variant="outline" className="font-mono text-xs">Perl::Critic</Badge>
            </div>
            
            {file.perlcritic.length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 p-4 rounded-md">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-medium">No static analysis issues found</span>
              </div>
            ) : (
              <div className="space-y-3">
                {file.perlcritic.sort((a, b) => b.severity - a.severity).map((finding, idx) => (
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

            <Collapsible open={isOpen} onOpenChange={setIsOpen} className="pt-4 mt-4 border-t">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full justify-between">
                  View Raw Output
                  <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-2">
                <pre className="bg-zinc-950 text-zinc-50 p-4 rounded-md overflow-x-auto text-xs font-mono">
                  {file.perlcriticRaw || "No raw output available."}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          </div>

          {/* AI Security Review Panel */}
          <div className="p-6 space-y-4 bg-card/50">
             <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-muted-foreground" />
                Security Review
              </h3>
              <Badge variant="outline" className="font-mono text-xs text-primary border-primary/20">AI Audit</Badge>
            </div>

            <div className="bg-primary/5 border border-primary/10 rounded-md p-4 mb-6">
              <p className="text-sm text-foreground leading-relaxed">
                {file.aiSummary}
              </p>
            </div>

            {file.aiReview.length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 p-4 rounded-md">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-medium">No security vulnerabilities detected</span>
              </div>
            ) : (
              <div className="space-y-4">
                {file.aiReview.map((finding, idx) => (
                  <div key={idx} className="border bg-card rounded-md p-4 text-sm shadow-sm">
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div className="font-semibold text-foreground">
                        {finding.category}
                      </div>
                      <Badge className={`${aiSeverityColors[finding.severity]} shrink-0 uppercase tracking-wider text-[10px]`}>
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
                      <span className="font-semibold text-xs uppercase tracking-wide text-muted-foreground block mb-1">Recommendation</span>
                      <p className="text-foreground">{finding.recommendation}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
        </div>
      </CardContent>
    </Card>
  );
}
