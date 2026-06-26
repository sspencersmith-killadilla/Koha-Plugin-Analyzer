import { Settings, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { POLICY_GROUPS, type PerlcriticSettings } from "@/hooks/usePerlcriticSettings";

const SEVERITY_LEVELS = [
  { value: 1, label: "Gentle", color: "bg-gray-500" },
  { value: 2, label: "Stern", color: "bg-blue-500" },
  { value: 3, label: "Harsh", color: "bg-yellow-500" },
  { value: 4, label: "Cruel", color: "bg-orange-500" },
  { value: 5, label: "Brutal", color: "bg-red-500" },
];

interface SettingsPanelProps {
  settings: PerlcriticSettings;
  activeGroupCount: number;
  onSeverityChange: (v: number) => void;
  onToggleGroup: (id: string) => void;
  onReset: () => void;
}

export function SettingsPanel({
  settings,
  activeGroupCount,
  onSeverityChange,
  onToggleGroup,
  onReset,
}: SettingsPanelProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Settings className="h-4 w-4" />
          Ruleset
          <Badge variant="secondary" className="text-xs font-mono px-1.5 py-0">
            {activeGroupCount}/{POLICY_GROUPS.length}
          </Badge>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[360px] sm:w-[420px] overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Perlcritic Ruleset
          </SheetTitle>
        </SheetHeader>

        {/* Minimum Severity */}
        <section className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Minimum Severity
            </h3>
            <span className="text-xs font-mono text-muted-foreground">
              {SEVERITY_LEVELS.find((l) => l.value === settings.minSeverity)?.label}
            </span>
          </div>
          <div className="flex gap-2">
            {SEVERITY_LEVELS.map((level) => {
              const isActive = settings.minSeverity === level.value;
              return (
                <button
                  key={level.value}
                  onClick={() => onSeverityChange(level.value)}
                  className={`flex-1 py-2 rounded-md text-xs font-semibold transition-all border ${
                    isActive
                      ? `${level.color} text-white border-transparent shadow-sm`
                      : "bg-muted text-muted-foreground border-border hover:border-foreground/20"
                  }`}
                >
                  {level.value}
                  <span className="block text-[10px] font-normal mt-0.5 opacity-80">
                    {level.label}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Only violations at or above this severity will be reported.
          </p>
        </section>

        <Separator className="my-4" />

        {/* Policy Groups */}
        <section className="mb-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
            Policy Groups
          </h3>
          <div className="space-y-2">
            {POLICY_GROUPS.map((group) => {
              const enabled = !settings.disabledGroups.includes(group.id);
              return (
                <button
                  key={group.id}
                  onClick={() => onToggleGroup(group.id)}
                  className={`w-full text-left p-3 rounded-md border transition-all ${
                    enabled
                      ? "bg-primary/5 border-primary/20 hover:bg-primary/10"
                      : "bg-muted/40 border-border/50 hover:bg-muted/70 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-medium ${enabled ? "text-foreground" : "text-muted-foreground"}`}>
                      {group.label}
                    </span>
                    <span
                      className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full transition-colors ${
                        enabled
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {enabled ? "ON" : "OFF"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {group.description}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {group.policies.map((p) => (
                      <span
                        key={p}
                        className="text-[10px] font-mono bg-background border border-border/60 px-1.5 py-0.5 rounded text-muted-foreground"
                      >
                        {p.split("::")[1]}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <Separator className="my-4" />

        <Button
          variant="ghost"
          size="sm"
          className="w-full gap-2 text-muted-foreground hover:text-foreground"
          onClick={onReset}
        >
          <RotateCcw className="h-4 w-4" />
          Reset to defaults
        </Button>
      </SheetContent>
    </Sheet>
  );
}
