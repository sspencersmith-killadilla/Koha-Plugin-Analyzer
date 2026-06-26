import { useState } from "react";
import { UploadZone } from "@/components/UploadZone";
import { AnalysisResults } from "@/components/AnalysisResults";
import { AnalysisResult } from "@workspace/api-client-react";
import { Shield, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Dashboard() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleReset = () => {
    setResult(null);
    setError(null);
    setIsAnalyzing(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 h-16 flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="font-bold text-lg tracking-tight">Koha Plugin Analyzer</h1>
          <div className="ml-auto">
            {result && (
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RefreshCw className="h-4 w-4 mr-2" />
                New Analysis
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {!result && !isAnalyzing && !error && (
          <div className="max-w-2xl mx-auto mt-12">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold mb-3 tracking-tight">Plugin Security Audit</h2>
              <p className="text-muted-foreground text-lg">
                Upload a Koha plugin to receive a comprehensive static analysis and AI security review.
              </p>
            </div>
            <UploadZone 
              onUploadStart={() => {
                setIsAnalyzing(true);
                setError(null);
              }}
              onUploadSuccess={(res) => {
                setResult(res);
                setIsAnalyzing(false);
              }}
              onUploadError={(err) => {
                setError(err);
                setIsAnalyzing(false);
              }}
            />
          </div>
        )}

        {isAnalyzing && (
          <div className="space-y-6">
            <div className="max-w-2xl mx-auto text-center mb-8">
              <h2 className="text-2xl font-bold animate-pulse text-primary">Analyzing Plugin...</h2>
              <p className="text-muted-foreground mt-2">Running perlcritic and AI security checks. This takes about 5-15 seconds.</p>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <Skeleton className="h-10 w-48" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
              <div className="space-y-4">
                <Skeleton className="h-10 w-48" />
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-48 w-full" />
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="max-w-2xl mx-auto mt-12">
            <Alert variant="destructive" className="mb-6">
              <AlertTitle>Analysis Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button onClick={handleReset} className="w-full">
              Try Again
            </Button>
          </div>
        )}

        {result && !isAnalyzing && (
          <AnalysisResults result={result} />
        )}
      </main>
    </div>
  );
}
