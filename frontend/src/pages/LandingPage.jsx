import React, { useState, useEffect } from 'react';
import { PRIMARY_EVENT, getEventById, fetchAuthoritativeEvent } from '../services/eventService';
import EventHero from '../components/event/EventHero';
import VenueOverview from '../components/event/VenueOverview';
import TicketCategories from '../components/event/TicketCategories';
import EventDetails from '../components/event/EventDetails';
import EventDiscovery from '../components/event/EventDiscovery';

export default function LandingPage({ eventId = 1, onSelectEvent, onNavigate }) {
  const [activeEvent, setActiveEvent] = useState(() => getEventById(eventId));

  useEffect(() => {
    const baseEvent = getEventById(eventId);
    setActiveEvent(baseEvent);

    let isMounted = true;
    if (Number(eventId) === 1) {
      fetchAuthoritativeEvent(1).then(liveEvent => {
        if (isMounted && liveEvent) {
          setActiveEvent(liveEvent);
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [eventId]);

  return (
    <div className="space-y-0">
      {/* 1. Event Hero Section */}
      <EventHero event={activeEvent} onNavigate={onNavigate} />

      {/* 2. Venue Overview & 3D Interactive Bowl */}
      <VenueOverview event={activeEvent} onNavigate={onNavigate} />

      {/* 3. Ticket Categories & Pricing Tiers */}
      <TicketCategories tiers={activeEvent.tiers} onNavigate={onNavigate} />

      {/* 4. Programme Timeline & Venue Security Policies */}
      <EventDetails event={activeEvent} />

      {/* 5. Discover More Events Catalog */}
      <EventDiscovery onSelectEvent={onSelectEvent} onNavigate={onNavigate} />
    </div>
  );
}
