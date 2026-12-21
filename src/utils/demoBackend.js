// Demo backend: an in-browser stand-in for the Flask API, used when no real
// backend is configured (e.g. the Vercel deployment). It mirrors the response
// shapes of backend/app/routes/* and the seed data in backend/init_db.py.
// State is kept in localStorage so registrations/edits survive page reloads.
import { AxiosError } from 'axios';

const STORAGE_KEY = 'samarthanam_demo_db_v1';

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const photo = (gender, n) => `https://randomuser.me/api/portraits/${gender}/${n}.jpg`;

function seed() {
  const now = new Date().toISOString();
  const users = [
    {
      id: 'u-admin', name: 'Admin User', email: 'admin@samarthanam.org', password: 'admin123', role: 'admin',
      profile: {
        department: 'Management', phone_number: '+91 9876543200', photo_url: photo('men', 32),
        permissions: ['manage_events', 'view_users', 'edit_settings', 'approve_volunteers'],
      },
    },
    {
      id: 'u-volunteer', name: 'John Volunteer', email: 'volunteer@example.com', password: 'volunteer123', role: 'volunteer',
      profile: {
        skills: ['Teaching', 'Communication', 'First Aid'], interests: ['Education', 'Health'],
        bio: 'Passionate about helping others and making a difference in the community.',
        availability: 'Weekends', points: 150, hours_contributed: 45, events_participated: ['e-1', 'e-3'],
        phone_number: '+91 9876543210', photo_url: photo('men', 45), address: '123 Volunteer St, Bengaluru',
        certificates: ['First Aid Certified', 'Teaching Excellence Award'], badges: ['Environmental Hero', 'Community Builder'],
      },
    },
    {
      id: 'u-participant', name: 'Sara Participant', email: 'participant@example.com', password: 'participant123', role: 'participant',
      profile: {
        disability_type: 'Visual Impairment', interests: ['Arts', 'Community', 'Technology'], events_attended: ['e-3', 'e-4'],
        phone_number: '+91 9876543211', emergency_contact: '+91 9876543222 (Relative)', age: '28',
        photo_url: photo('women', 44), address: '456 Participant Ave, Bengaluru', special_needs: 'Screen reader accessibility required',
      },
    },
  ];

  // Extra volunteers so the leaderboard and admin lists look populated.
  [
    ['Priya Sharma', 'women', 12, 420, 96], ['Arjun Rao', 'men', 22, 310, 72], ['Meera Iyer', 'women', 28, 265, 60],
    ['Rahul Verma', 'men', 51, 190, 41], ['Ananya Gupta', 'women', 65, 120, 30], ['Karthik N', 'men', 76, 85, 18],
  ].forEach(([name, g, n, points, hours], i) => {
    users.push({
      id: `u-v${i + 1}`, name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, password: 'demo123', role: 'volunteer',
      profile: {
        skills: ['Communication'], interests: ['Community'], bio: '', availability: 'Weekends',
        points, hours_contributed: hours, events_participated: [], photo_url: photo(g, n), badges: [],
      },
    });
  });

  const base = { requirements: [], skills_needed: [], created_at: now, updated_at: now };
  const events = [
    {
      ...base, event_id: 'e-1', event_name: 'Charity Run 2026',
      description: 'Annual charity run to raise funds for visual impairment education',
      start_date: daysFromNow(30), end_date: daysFromNow(30), location: 'Cubbon Park', category: 'Sports',
      status: 'Upcoming', publish_event: true, points_awarded: 50, hours_required: 4, participant_limit: 100,
      age_restriction: 'No Restriction', contact_information: 'run@samarthanam.org', event_image: '/images/blind-cricket.jpg',
      requirements: ['No health issues', 'Comfortable running gear'], skills_needed: ['Running', 'First Aid'],
      participants: [{ user_id: 'u-volunteer', role: 'volunteer', status: 'confirmed' }],
    },
    {
      ...base, event_id: 'e-2', event_name: 'Education Workshop',
      description: 'Workshop on teaching methods for visually impaired students',
      start_date: daysFromNow(45), end_date: daysFromNow(46), location: 'Samarthanam Center', category: 'Education',
      status: 'Upcoming', publish_event: true, points_awarded: 30, hours_required: 6, participant_limit: 30,
      age_restriction: '18+', contact_information: 'workshop@samarthanam.org', event_image: '/images/education.png',
      requirements: ['Teaching experience preferred', 'Patience with children'], skills_needed: ['Teaching', 'Communication'],
      participants: [],
    },
    {
      ...base, event_id: 'e-3', event_name: 'Art Exhibition',
      description: 'Art exhibition featuring works by differently-abled artists',
      start_date: daysFromNow(-5), end_date: daysFromNow(5), location: 'Gallery 1', category: 'Cultural',
      status: 'Ongoing', publish_event: true, points_awarded: 25, hours_required: 3, participant_limit: 50,
      age_restriction: 'Family Friendly', contact_information: 'art@samarthanam.org', event_image: '/images/arts-culture.jpg',
      requirements: ['Art appreciation', 'Good with people'], skills_needed: ['Art', 'Communication'],
      participants: [
        { user_id: 'u-volunteer', role: 'volunteer', status: 'confirmed' },
        { user_id: 'u-participant', role: 'participant', status: 'confirmed' },
      ],
    },
    {
      ...base, event_id: 'e-4', event_name: 'Career Fair for Differently-Abled',
      description: 'Career fair connecting differently-abled job seekers with inclusive employers',
      start_date: daysFromNow(-30), end_date: daysFromNow(-30), location: 'Convention Center', category: 'Community',
      status: 'Completed', publish_event: true, points_awarded: 35, hours_required: 8, participant_limit: 150,
      age_restriction: '18+', contact_information: 'careers@samarthanam.org', event_image: '/images/livelihood.jpg',
      requirements: ['Professional attire'], skills_needed: ['Communication', 'Career Guidance', 'Networking'],
      participants: [{ user_id: 'u-participant', role: 'participant', status: 'confirmed' }],
    },
  ];
  return { users, events, nextId: 1 };
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to fresh seed */ }
  const db = seed();
  save(db);
  return db;
}

function save(db) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch { /* ignore quota errors */ }
}

const serializeUser = ({ password, ...u }) => u; // eslint-disable-line no-unused-vars

const levelFor = (p) => (p < 100 ? 1 : p < 250 ? 2 : p < 500 ? 3 : p < 1000 ? 4 : 5);
const nextLevelFor = (p) => (p < 100 ? 100 : p < 250 ? 250 : p < 500 ? 500 : p < 1000 ? 1000 : 2000);

function currentUser(db, config) {
  const auth = config.headers?.Authorization || config.headers?.authorization || '';
  const token = String(auth).replace(/^Bearer\s+/, '') || (typeof localStorage !== 'undefined' && localStorage.getItem('token'));
  if (!token || !token.startsWith('demo.')) return null;
  return db.users.find((u) => u.id === token.slice(5)) || null;
}

function respond(config, status, data) {
  const response = { data, status, statusText: String(status), headers: {}, config, request: {} };
  if (status >= 400) {
    const err = new AxiosError(data?.error || data?.message || 'Request failed', status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST', config, {}, response);
    return Promise.reject(err);
  }
  return Promise.resolve(response);
}

function handle(config) {
  const db = load();
  const method = (config.method || 'get').toLowerCase();
  const url = new URL(config.url || '/', 'http://demo');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const q = url.searchParams;
  let body = config.data;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const me = currentUser(db, config);
  const needAuth = () => respond(config, 401, { error: 'Authentication required' });
  let m;

  // ---- auth ----
  if (path === '/auth/login' && method === 'post') {
    const user = db.users.find((u) => u.email.toLowerCase() === String(body.email || '').toLowerCase());
    if (!user) return respond(config, 401, { error: 'User not registered. Please create an account first.' });
    if (user.password !== body.password) return respond(config, 401, { error: 'Invalid password. Please try again.' });
    return respond(config, 200, { message: 'Login successful', user: serializeUser(user), token: `demo.${user.id}` });
  }
  if (path === '/auth/register' && method === 'post') {
    if (!body.name || !body.email || !body.password) return respond(config, 400, { error: 'Missing required fields' });
    if (db.users.some((u) => u.email.toLowerCase() === body.email.toLowerCase())) {
      return respond(config, 400, { error: 'User with this email already exists' });
    }
    const role = body.role || 'volunteer';
    const profile = role === 'volunteer'
      ? { skills: [], interests: [], bio: '', availability: '', points: 0, hours_contributed: 0, events_participated: [], badges: [] }
      : role === 'participant' ? { interests: [], events_attended: [] } : {};
    const user = { id: `u-new${db.nextId++}`, name: body.name, email: body.email, password: body.password, role, profile: { ...profile, ...(body.profile || {}) } };
    db.users.push(user);
    save(db);
    return respond(config, 201, { message: 'User registered successfully', user: serializeUser(user), token: `demo.${user.id}` });
  }
  if (path === '/auth/validate-token') {
    if (!me) return respond(config, 401, { valid: false, message: 'Invalid token' });
    return respond(config, 200, { valid: true, message: 'Token is valid', user: serializeUser(me) });
  }

  // ---- events ----
  if (path === '/events' && method === 'get') {
    const isAdmin = me?.role === 'admin';
    let events = db.events;
    if (q.get('status')) events = events.filter((e) => e.status === q.get('status'));
    if (q.get('category')) events = events.filter((e) => e.category === q.get('category'));
    if (!isAdmin || q.get('published') === 'true') events = events.filter((e) => e.publish_event);
    return respond(config, 200, { events, count: events.length });
  }
  if (path === '/events' && method === 'post') {
    if (me?.role !== 'admin') return respond(config, 403, { error: 'Admin access required' });
    const now = new Date().toISOString();
    const event = {
      participants: [], requirements: [], skills_needed: [], status: 'Upcoming', publish_event: true,
      event_image: '/images/event-placeholder.jpg', ...body,
      points_awarded: Number(body.points_awarded || 0), hours_required: Number(body.hours_required || 0),
      participant_limit: Number(body.participant_limit || 0),
      event_id: `e-new${db.nextId++}`, created_at: now, updated_at: now,
    };
    db.events.push(event);
    save(db);
    return respond(config, 201, { message: 'Event created successfully', event });
  }
  if ((m = path.match(/^\/events\/([^/]+)$/))) {
    const idx = db.events.findIndex((e) => e.event_id === m[1]);
    if (idx < 0) return respond(config, 404, { error: 'Event not found' });
    if (method === 'get') return respond(config, 200, db.events[idx]);
    if (me?.role !== 'admin') return respond(config, 403, { error: 'Admin access required' });
    if (method === 'put') {
      db.events[idx] = { ...db.events[idx], ...body, event_id: m[1], updated_at: new Date().toISOString() };
      save(db);
      return respond(config, 200, { message: 'Event updated successfully', event: db.events[idx] });
    }
    if (method === 'delete') {
      db.events.splice(idx, 1);
      save(db);
      return respond(config, 200, { message: 'Event deleted successfully' });
    }
  }
  if ((m = path.match(/^\/events\/([^/]+)\/(register|cancel|participants)$/))) {
    if (!me) return needAuth();
    const event = db.events.find((e) => e.event_id === m[1]);
    if (!event) return respond(config, 404, { error: 'Event not found' });
    const action = m[2];
    const listKey = me.role === 'participant' ? 'events_attended' : 'events_participated';
    if (action === 'register') {
      if (!event.publish_event) return respond(config, 400, { error: 'Event is not published' });
      if (event.participants.some((p) => p.user_id === me.id)) {
        return respond(config, 400, { error: 'User is already registered for this event' });
      }
      if (event.participant_limit && event.participants.length >= event.participant_limit) {
        return respond(config, 400, { error: 'Event is full' });
      }
      event.participants.push({ user_id: me.id, role: me.role, status: 'confirmed' });
      me.profile[listKey] = [...new Set([...(me.profile[listKey] || []), event.event_id])];
      save(db);
      return respond(config, 200, { message: 'Successfully registered for event', event_id: event.event_id });
    }
    if (action === 'cancel') {
      if (!event.participants.some((p) => p.user_id === me.id)) {
        return respond(config, 400, { error: 'User is not registered for this event' });
      }
      event.participants = event.participants.filter((p) => p.user_id !== me.id);
      me.profile[listKey] = (me.profile[listKey] || []).filter((id) => id !== event.event_id);
      save(db);
      return respond(config, 200, { message: 'Registration cancelled successfully', event_id: event.event_id });
    }
    const participants = event.participants.map((p) => {
      const u = db.users.find((x) => x.id === p.user_id);
      return u ? { ...serializeUser(u), registration: p } : p;
    });
    return respond(config, 200, { participants, count: participants.length });
  }

  // ---- users ----
  if (path === '/users/profile') {
    if (!me) return needAuth();
    if (method === 'get') return respond(config, 200, serializeUser(me));
    if (method === 'put') {
      me.profile = { ...me.profile, ...(body.profile || {}) };
      save(db);
      return respond(config, 200, { message: 'Profile updated successfully', user: serializeUser(me) });
    }
  }
  if (path === '/users/events') {
    if (!me) return needAuth();
    const ids = new Set([...(me.profile.events_participated || []), ...(me.profile.events_attended || [])]);
    const events = db.events.filter((e) => ids.has(e.event_id) || e.participants.some((p) => p.user_id === me.id));
    return respond(config, 200, { events, count: events.length });
  }
  if (path === '/users/leaderboard') {
    const vols = db.users.filter((u) => u.role === 'volunteer')
      .sort((a, b) => (b.profile.points || 0) - (a.profile.points || 0)).slice(0, 20);
    const data = vols.map((v, i) => {
      const p = v.profile || {};
      const points = p.points || 0;
      return {
        ...serializeUser(v), rank: i + 1, displayName: v.name, points,
        level: levelFor(points), nextLevelPoints: nextLevelFor(points),
        hoursVolunteered: p.hours_contributed || 0,
        eventsAttended: p.events_participated || [], eventsRegistered: p.events_participated || [],
        badgesEarned: p.badges || [],
        badges: (p.badges || []).map((b) => ({ id: b, name: b, description: `Earned the ${b} badge`, icon: 'award', earnedDate: new Date().toISOString() })),
        stats: { totalEvents: (p.events_participated || []).length, totalHours: p.hours_contributed || 0, categoryDistribution: [], monthlyActivity: [] },
      };
    });
    return respond(config, 200, data);
  }
  if (path === '/users' && method === 'get') {
    if (me?.role !== 'admin') return respond(config, 403, { error: 'Admin access required' });
    const role = q.get('role');
    const users = db.users.filter((u) => !role || u.role === role).map(serializeUser);
    return respond(config, 200, { users, count: users.length });
  }
  if ((m = path.match(/^\/users\/([^/]+)$/))) {
    const user = db.users.find((u) => u.id === m[1]);
    if (!user) return respond(config, 404, { error: 'User not found' });
    return respond(config, 200, serializeUser(user));
  }

  return respond(config, 404, { error: `Demo mode: no handler for ${method.toUpperCase()} ${path}` });
}

// Axios adapter: small delay so loading states still show briefly.
export function demoAdapter(config) {
  return new Promise((resolve) => setTimeout(resolve, 150)).then(() => handle(config));
}

export function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
}
