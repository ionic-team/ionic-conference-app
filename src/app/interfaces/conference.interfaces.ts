export interface Speaker {
  name: string;
  profilePic: string;
  instagram: string;
  twitter: string;
  about: string;
  title: string;
  location: string;
  email: string;
  phone: string;
  id: string;
  sessions?: Session[];
}

export interface Session {
  hide?: boolean;
  name: string;
  location: string;
  description?: string;
  speakerNames: string[];
  timeStart: string;
  timeEnd: string;
  categories: string[];
  // The event type of a general event with no category, such as "Food & Drink", shown as its badge
  eventType?: string;
  id: string;
  speakers?: Speaker[];
}

export interface Group {
  time: string;
  sessions: Session[];
  hide?: boolean;
}

export interface ScheduleDay {
  date: string;
  groups: Group[];
  shownSessions?: number;
}

export interface Category {
  name: string;
}

export interface MapLocation {
  name: string;
  lat: number;
  lng: number;
  center?: boolean;
}

export interface ConferenceData {
  // IANA time zone of the venue, for example "America/Chicago"
  timeZone: string;
  schedule: ScheduleDay[];
  speakers: Speaker[];
  categories: Category[];
  map: MapLocation[];
}

export interface Location {
  id: number;
  name: string;
  lat: number;
  lng: number;
  center?: boolean;
}
