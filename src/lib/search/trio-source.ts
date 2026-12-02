export type TrioSearchRecord = {
  id: string;
  name: string;
  region: string;
  occupancy: number;
  capacity: number;
  openRoles: string[];
  members: { username: string; avatar: string | null }[];
  href: string;
};

export type TrioSearchSource = {
  /** False until a real trio collection is connected. Search must not invent teams. */
  readonly ready: boolean;
  search(input: { text: string; limit: number; cursor: string }): Promise<{ records: TrioSearchRecord[]; nextCursor: string | null }>;
};

export const trioSearchSource: TrioSearchSource = {
  ready: false,
  async search() {
    return { records: [], nextCursor: null };
  },
};
