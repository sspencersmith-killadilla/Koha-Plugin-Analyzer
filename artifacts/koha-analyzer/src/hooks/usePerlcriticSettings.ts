import { useState, useEffect, useCallback } from "react";

export interface PolicyGroup {
  id: string;
  label: string;
  description: string;
  policies: string[];
  defaultEnabled: boolean;
}

export const POLICY_GROUPS: PolicyGroup[] = [
  {
    id: "testing",
    label: "Strict & Warnings",
    description: "Enforce use strict and use warnings in every file",
    policies: [
      "TestingAndDebugging::ProhibitNoStrict",
      "TestingAndDebugging::ProhibitNoWarnings",
    ],
    defaultEnabled: true,
  },
  {
    id: "input_output",
    label: "I/O Safety",
    description: "Require safe file I/O — no two-argument open, check return values",
    policies: ["InputOutput::ProhibitTwoArgOpen", "InputOutput::RequireCheckedOpen"],
    defaultEnabled: true,
  },
  {
    id: "builtin",
    label: "Risky Built-ins",
    description: "Flag stringy eval and select-based sleep",
    policies: [
      "BuiltinFunctions::ProhibitStringyEval",
      "BuiltinFunctions::ProhibitSleepViaSelect",
    ],
    defaultEnabled: true,
  },
  {
    id: "variables",
    label: "Variable Usage",
    description: "Require lexical loop iterators and flag unused variables",
    policies: [
      "Variables::RequireLexicalLoopIterators",
      "Variables::ProhibitUnusedVariables",
    ],
    defaultEnabled: true,
  },
  {
    id: "modules",
    label: "Module Requirements",
    description: "Require explicit package declarations",
    policies: ["Modules::RequireExplicitPackage", "Modules::RequireVersionVar"],
    defaultEnabled: true,
  },
  {
    id: "subroutines",
    label: "Subroutine Complexity",
    description: "Flag subroutines with excessive cyclomatic complexity",
    policies: ["Subroutines::ProhibitExcessComplexity"],
    defaultEnabled: true,
  },
  {
    id: "regex",
    label: "Regex Complexity",
    description: "Flag overly long or complex regular expressions",
    policies: ["RegularExpressions::ProhibitComplexRegexes"],
    defaultEnabled: false,
  },
  {
    id: "magic_numbers",
    label: "Magic Numbers",
    description: "Flag numeric literals that should be named constants",
    policies: ["ValuesAndExpressions::ProhibitMagicNumbers"],
    defaultEnabled: false,
  },
  {
    id: "miscellanea",
    label: "Tie Usage",
    description: "Flag use of tie() for variable magic",
    policies: ["Miscellanea::ProhibitTies"],
    defaultEnabled: false,
  },
];

export interface PerlcriticSettings {
  minSeverity: number;
  disabledGroups: string[];
}

export const DEFAULT_SETTINGS: PerlcriticSettings = {
  minSeverity: 3,
  disabledGroups: POLICY_GROUPS.filter((g) => !g.defaultEnabled).map((g) => g.id),
};

const STORAGE_KEY = "koha-analyzer-perlcritic-settings";

function loadSettings(): PerlcriticSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      minSeverity:
        typeof parsed.minSeverity === "number" &&
        parsed.minSeverity >= 1 &&
        parsed.minSeverity <= 5
          ? parsed.minSeverity
          : DEFAULT_SETTINGS.minSeverity,
      disabledGroups: Array.isArray(parsed.disabledGroups)
        ? parsed.disabledGroups
        : DEFAULT_SETTINGS.disabledGroups,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function usePerlcriticSettings() {
  const [settings, setSettings] = useState<PerlcriticSettings>(loadSettings);

  const save = useCallback((next: PerlcriticSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const setSeverity = useCallback(
    (v: number) => save({ ...settings, minSeverity: v }),
    [settings, save]
  );

  const toggleGroup = useCallback(
    (id: string) => {
      const disabled = settings.disabledGroups.includes(id)
        ? settings.disabledGroups.filter((g) => g !== id)
        : [...settings.disabledGroups, id];
      save({ ...settings, disabledGroups: disabled });
    },
    [settings, save]
  );

  const reset = useCallback(() => save(DEFAULT_SETTINGS), [save]);

  // Derive the flat list of disabled policy names from disabled group ids
  const disabledPolicies = POLICY_GROUPS.filter((g) =>
    settings.disabledGroups.includes(g.id)
  ).flatMap((g) => g.policies);

  const activeGroupCount = POLICY_GROUPS.length - settings.disabledGroups.length;

  return { settings, setSeverity, toggleGroup, reset, disabledPolicies, activeGroupCount };
}
