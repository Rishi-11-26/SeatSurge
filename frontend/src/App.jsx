import React, { useState, useEffect } from 'react';
import AppLayout from './components/layout/AppLayout';
import LandingPage from './pages/LandingPage';
import QueuePage from './pages/QueuePage';
import SeatsPage from './pages/SeatsPage';
import CheckoutPage from './pages/CheckoutPage';

// Supported route identifiers
const VALID_ROUTES = ['landing', 'queue', 'seats', 'checkout'];

function parseHash(hash) {
  const clean = hash.replace(/^#\/?/, '').toLowerCase().trim();
  return VALID_ROUTES.includes(clean) ? clean : 'landing';
}

export default function App() {
  const [activeRoute, setActiveRoute] = useState(() => {
    return parseHash(window.location.hash);
  });

  const [selectedEventId, setSelectedEventId] = useState(() => {
    const initialRoute = parseHash(window.location.hash);
    if (initialRoute === 'landing') {
      sessionStorage.removeItem('seatsurge_selected_event_id');
      return 1;
    }
    const saved = Number(sessionStorage.getItem('seatsurge_selected_event_id'));
    return saved >= 1 && saved <= 4 ? saved : 1;
  });

  // Synchronize route with URL hash changes (back/forward, direct link, refresh)
  useEffect(() => {
    const handleHashChange = () => {
      setActiveRoute(parseHash(window.location.hash));
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Programmatic navigation — updates browser URL hash
  const navigateTo = (route) => {
    if (route === 'landing') {
      setSelectedEventId(1);
      sessionStorage.removeItem('seatsurge_selected_event_id');
    }
    const targetHash = route === 'landing' ? '#/' : `#/${route}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setActiveRoute(route);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectEvent = (eventId) => {
    const id = Number(eventId) || 1;
    setSelectedEventId(id);
    sessionStorage.setItem('seatsurge_selected_event_id', String(id));
  };

  return (
    <AppLayout activeRoute={activeRoute} onNavigate={navigateTo}>
      {activeRoute === 'landing'  && (
        <LandingPage
          eventId={selectedEventId}
          onSelectEvent={handleSelectEvent}
          onNavigate={navigateTo}
        />
      )}
      {activeRoute === 'queue' && (
        <QueuePage
          eventId={selectedEventId}
          onNavigate={navigateTo}
        />
      )}
      {activeRoute === 'seats' && (
        <SeatsPage
          eventId={selectedEventId}
          onNavigate={navigateTo}
        />
      )}
      {activeRoute === 'checkout' && (
        <CheckoutPage
          eventId={selectedEventId}
          onNavigate={navigateTo}
        />
      )}
    </AppLayout>
  );
}
