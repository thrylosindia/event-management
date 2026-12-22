export const KR_UNIVERSITY = "KR Mangalam University";

export type UniversityChoice = "kr" | "other" | "";

export interface UniversityDetails {
  universityChoice: UniversityChoice;
  universityName: string;
  roll: string;
}

/**
 * Validates university selection, university name, and roll number.
 * KR Mangalam students must use their 10-digit roll starting with 26;
 * external students may use any roll number but must name their university.
 */
export function universityErrors(student: UniversityDetails): string[] {
  if (!student.universityChoice) {
    return ["Select a university"];
  }

  const roll = student.roll.trim();

  if (student.universityChoice === "kr") {
    return /^26\d{8}$/.test(roll) ? [] : ["KR Mangalam roll number must be 10 digits starting with 26"];
  }

  return [
    ...(!roll ? ["Roll number is required"] : []),
    ...(!student.universityName.trim() ? ["University name is required"] : []),
  ];
}

/** Indian mobile numbers: exactly 10 digits. */
export const isValidPhone = (phone: string) => /^\d{10}$/.test(phone.trim());

