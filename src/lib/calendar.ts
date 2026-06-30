import { getAccessToken } from './auth';

export async function fetchFreeBusy(timeMin: string, timeMax: string) {
  const token = await getAccessToken();
  if (!token) return null;

  const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      timeMin,
      timeMax,
      items: [{ id: 'primary' }]
    })
  });
  
  if (!res.ok) {
    console.error('Failed to fetch free/busy', await res.text());
    return null;
  }
  
  const data = await res.json();
  return data.calendars?.primary?.busy || [];
}

export async function createCalendarEvent(title: string, startTime: string, durationMinutes: number) {
  const token = await getAccessToken();
  if (!token) return null;

  const start = new Date(startTime);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      summary: `Clutch: ${title}`,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 15 }
        ]
      }
    })
  });

  if (!res.ok) {
    console.error('Failed to create event', await res.text());
    return null;
  }

  const data = await res.json();
  return data.id;
}

export async function updateCalendarEvent(eventId: string, title: string, startTime: string, durationMinutes: number) {
  const token = await getAccessToken();
  if (!token) return null;

  const start = new Date(startTime);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      summary: `Clutch: ${title}`,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() }
    })
  });

  if (!res.ok) {
    console.error('Failed to update event', await res.text());
    return false;
  }
  return true;
}

export async function deleteCalendarEvent(eventId: string) {
  const token = await getAccessToken();
  if (!token) return false;

  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!res.ok) {
    console.error('Failed to delete event', await res.text());
    return false;
  }
  return true;
}

export async function listCalendarEvents(timeMin: string, timeMax: string) {
  const token = await getAccessToken();
  if (!token) return [];

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime'
  });

  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (!res.ok) {
    console.error('Failed to fetch events', await res.text());
    return [];
  }

  const data = await res.json();
  return data.items || [];
}
