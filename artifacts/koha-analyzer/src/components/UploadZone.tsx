import { useState } from "react";
import { Upload } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface UploadZoneProps {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
}

export function UploadZone({ onFileSelected, disabled = false }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSelect(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (disabled) return;
    if (e.target.files && e.target.files.length > 0) {
      validateAndSelect(e.target.files[0]);
    }
  };

  const validateAndSelect = (file: File) => {
    if (!file.name.endsWith(".pm") && !file.name.endsWith(".zip")) {
      return;
    }
    onFileSelected(file);
  };

  return (
    <Card
      className={`border-2 border-dashed transition-colors duration-200 ${
        isDragging ? "border-primary bg-primary/5" : "border-border bg-card"
      } ${disabled ? "opacity-50 pointer-events-none" : "hover:border-primary/50 cursor-pointer"}`}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={() => !disabled && document.getElementById("file-upload")?.click()}
    >
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <input
          id="file-upload"
          type="file"
          className="hidden"
          accept=".pm,.zip"
          onChange={handleChange}
          disabled={disabled}
        />
        <div className="rounded-full bg-secondary p-4 mb-4">
          <Upload className="h-8 w-8 text-primary" />
        </div>
        <h3 className="text-xl font-semibold mb-2">Upload Koha Plugin</h3>
        <p className="text-muted-foreground max-w-sm">
          Drag and drop your{" "}
          <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">.pm</code> or{" "}
          <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">.zip</code> file
          here, or click to browse.
        </p>
      </CardContent>
    </Card>
  );
}
