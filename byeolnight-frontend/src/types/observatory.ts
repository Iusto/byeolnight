const visitNotes = ['reservation', 'family', 'local', 'solar', 'event', 'age', 'phone', 'onsite'] as const;
type VisitNote = typeof visitNotes[number];

export function isVisitNote(note: string): note is VisitNote {
  return visitNotes.some(key => key === note);
}

export interface Observatory {
  id: string;
  name: string;
  region: string;
  address: string;
  latitude: number;
  longitude: number;
  visitUrl: string;
  visitNotes?: VisitNote[];
  coordinateSourceUrl: string;
  verifiedAt: string;
  autoVerified?: boolean;
}
