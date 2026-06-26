import { useState } from "react";
import { Upload, FileCode, AlertCircle, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AnalysisResult } from "@workspace/api-client-react";

interface UploadZoneProps {
  onUploadStart: () => void;
  onUploadSuccess: (result: AnalysisResult) => void;
  onUploadError: (error: string) => void;
}

export function UploadZone({ onUploadStart, onUploadSuccess, onUploadError }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      await processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    if (!file.name.endsWith('.pm') && !file.name.endsWith('.zip')) {
      onUploadError("Invalid file type. Please upload a .pm or .zip file.");
      return;
    }

    setIsUploading(true);
    onUploadStart();

    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const response = await fetch(`${import.meta.env.BASE_URL}api/analyze`, {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Upload failed");
      }
      
      const result: AnalysisResult = await response.json();
      onUploadSuccess(result);
    } catch (err: any) {
      onUploadError(err.message || "An unexpected error occurred");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card 
      className={`border-2 border-dashed transition-colors duration-200 ${
        isDragging ? 'border-primary bg-primary/5' : 'border-border bg-card'
      } ${isUploading ? 'opacity-50 pointer-events-none' : 'hover:border-primary/50 cursor-pointer'}`}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={() => !isUploading && document.getElementById('file-upload')?.click()}
    >
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <input 
          id="file-upload" 
          type="file" 
          className="hidden" 
          accept=".pm,.zip" 
          onChange={handleChange}
          disabled={isUploading}
        />
        {isUploading ? (
          <Loader2 className="h-12 w-12 text-primary animate-spin mb-4" />
        ) : (
          <div className="rounded-full bg-secondary p-4 mb-4">
            <Upload className="h-8 w-8 text-primary" />
          </div>
        )}
        <h3 className="text-xl font-semibold mb-2">
          {isUploading ? "Analyzing Plugin..." : "Upload Koha Plugin"}
        </h3>
        <p className="text-muted-foreground max-w-sm">
          Drag and drop your <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">.pm</code> or <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">.zip</code> file here, or click to browse.
        </p>
      </CardContent>
    </Card>
  );
}
