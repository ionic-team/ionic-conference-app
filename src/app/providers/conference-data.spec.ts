// The fingerprint test reads the data file from disk with Node APIs.
/// <reference types="node" />

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import conferenceData from '../../assets/data/data.json';
import type { ConferenceData, Session } from '../interfaces/conference.interfaces';

const data = conferenceData as ConferenceData;

const DATA_SHA256 = '2592e0fec0eaab22b1722a8d78f94dfab8d5720f5318ca6bab689c7b44860621';

const ROOMS = [
  'Madison Ballroom',
  'Lecture Hall',
  'Hall of Ideas E',
  'Hall of Ideas F',
  'Hall of Ideas G',
  'Community Terrace',
  'Grand Terrace',
  'Rooftop Garden',
];

// The general events, which have no category, and the event badge each one is shown with.
const GENERAL_EVENTS: Record<string, string> = {
  'Registration and Badge Pickup': 'Registration',
  Breakfast: 'Food & Drink',
  Lunch: 'Food & Drink',
  'Coffee Break': 'Break',
  'Closing Remarks': 'Conference Event',
  'Welcome Reception': 'Social Event',
  'Conference Party': 'Social Event',
};

// Full ISO 8601 date and time with an explicit offset, for example 2027-10-12T08:30:00-05:00.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/;

const sessionsOf = (day: ConferenceData['schedule'][number]) => day.groups.flatMap((group) => group.sessions);
const allSessions: Session[] = data.schedule.flatMap(sessionsOf);
const categoryNames = data.categories.map((category) => category.name);
const speakerNames = data.speakers.map((speaker) => speaker.name);

describe('conference data', () => {
  // The conference data is shared, so this fingerprint changes whenever the data does.
  // Update it after a deliberate data change, along with any tests that depend on the data.
  it('should match the expected fingerprint', () => {
    const file = readFileSync('src/assets/data/data.json');

    expect(createHash('sha256').update(file).digest('hex')).toBe(DATA_SHA256);
  });

  it('should have the expected number of sessions and time slots on each day', () => {
    expect(data.schedule.map((day) => day.date)).toEqual(['2027-10-12', '2027-10-13', '2027-10-14']);
    expect(data.schedule.map((day) => sessionsOf(day).length)).toEqual([23, 22, 27]);
    expect(data.schedule.map((day) => day.groups.length)).toEqual([11, 11, 12]);
  });

  it('should give every session an id, a name and a known room', () => {
    for (const session of allSessions) {
      expect(session.id, JSON.stringify(session)).toBeTruthy();
      expect(session.name.trim(), `session ${session.id}`).not.toBe('');
      expect(ROOMS, `session ${session.id}`).toContain(session.location);
    }
  });

  // Ids 2, 3 and 5 belonged to Tuesday sessions that were removed or replaced, and the later ids were not renumbered.
  it('should number the sessions from 1 to 75 without repeats, skipping the removed ids 2, 3 and 5', () => {
    const ids = allSessions.map((session) => Number(session.id));
    const expected = Array.from({ length: 75 }, (_, i) => i + 1).filter((id) => id !== 2 && id !== 3 && id !== 5);

    expect([...ids].sort((a, b) => a - b)).toEqual(expected);
  });

  it('should give every session valid times on its day that start with its time slot', () => {
    for (const day of data.schedule) {
      for (const group of day.groups) {
        expect(group.time).toMatch(ISO_TIME);
        expect(group.time.slice(0, 10)).toBe(day.date);

        for (const session of group.sessions) {
          const label = `session ${session.id}`;
          expect(session.timeStart, label).toMatch(ISO_TIME);
          expect(session.timeEnd, label).toMatch(ISO_TIME);
          expect(session.timeStart.slice(0, 10), label).toBe(day.date);
          expect(session.timeEnd.slice(0, 10), label).toBe(day.date);
          expect(Date.parse(session.timeEnd), label).toBeGreaterThan(Date.parse(session.timeStart));
          expect(Date.parse(session.timeStart), label).toBe(Date.parse(group.time));
        }
      }
    }
  });

  it('should only have the general events without a category, each with a description and its event badge', () => {
    const general = allSessions.filter((session) => session.categories.length === 0);

    expect(general.length).toBe(14);
    expect([...new Set(general.map((session) => session.name))].sort()).toEqual(Object.keys(GENERAL_EVENTS).sort());
    for (const session of general) {
      expect(session.description?.trim(), `session ${session.id}`).toBeTruthy();
      expect(session.eventType, `session ${session.id}`).toBe(GENERAL_EVENTS[session.name]);
    }
  });

  it('should give every other session exactly one known category and no event badge', () => {
    expect(categoryNames).toEqual(['Ionic', 'Angular', 'React', 'Vue', 'Design', 'Tooling', 'Community']);

    for (const session of allSessions.filter((s) => s.categories.length > 0)) {
      expect(session.categories.length, `session ${session.id}`).toBe(1);
      expect(categoryNames, `session ${session.id}`).toContain(session.categories[0]);
      expect(session.eventType, `session ${session.id}`).toBeUndefined();
    }
  });

  it('should give every session a description', () => {
    for (const session of allSessions) {
      expect(session.description?.trim(), `session ${session.id}`).toBeTruthy();
    }
  });

  it('should not book two sessions in the same room at the same time', () => {
    for (const room of ROOMS) {
      const booked = allSessions
        .filter((session) => session.location === room)
        .sort((a, b) => Date.parse(a.timeStart) - Date.parse(b.timeStart));

      for (let i = 1; i < booked.length; i++) {
        const previous = booked[i - 1];
        const next = booked[i];
        expect(
          Date.parse(next.timeStart),
          `${room}: session ${next.id} starts before session ${previous.id} ends`,
        ).toBeGreaterThanOrEqual(Date.parse(previous.timeEnd));
      }
    }
  });

  it('should only name speakers that are in the speaker list', () => {
    for (const session of allSessions) {
      for (const name of session.speakerNames ?? []) {
        expect(speakerNames, `session ${session.id}`).toContain(name);
      }
    }
  });
});
