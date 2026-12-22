import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KR_UNIVERSITY, UniversityChoice } from "@/lib/registration-university";

interface Props {
  label: string;
  choice: UniversityChoice;
  name: string;
  onChoice: (choice: UniversityChoice) => void;
  onName: (name: string) => void;
}

export default function UniversityPicker({ label, choice, name, onChoice, onName }: Props) {
  return (
    <fieldset className="min-w-0 space-y-3 md:col-span-2">
      <legend className="mb-2 text-sm font-semibold">
        University <span className="text-destructive">*</span>
      </legend>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(
          [
            ["kr", KR_UNIVERSITY],
            ["other", "Other University"],
          ] as const
        ).map(([value, title]) => {
          const selected = choice === value;

          return (
            <Button
              key={value}
              type="button"
              variant="outline"
              aria-label={`${label}: ${title}`}
              aria-pressed={selected}
              onClick={() => onChoice(value)}
              className={`h-auto min-h-16 whitespace-normal rounded-lg px-3 py-3 transition-colors ${
                selected ? "border-primary bg-primary/15 text-primary" : "hover:border-primary/50"
              }`}
            >
              {title}
            </Button>
          );
        })}
      </div>

      {choice === "other" && (
        <Input
          id={`${label.replace(/\s+/g, "-").toLowerCase()}-university`}
          aria-label={`${label} university name`}
          placeholder="University Name *"
          value={name}
          maxLength={200}
          autoComplete="organization"
          onChange={(event) => onName(event.target.value)}
        />
      )}
    </fieldset>
  );
}
