import React, { useState, useEffect } from 'react';
import { PRIMARY_EVENT, fetchAuthoritativeEvent } from '../services/eventService';
import EventHero from '../components/event/EventHero';
import VenueOverview from '../components/event/VenueOverview';
import TicketCategories from '../components/event/TicketCategories';
import EventDetails from '../components/event/EventDetails';
import EventDiscovery from '../components/event/EventDiscovery';
import { Info, Wifi } from 'lucide-react';

export default function LandingPage({ onNavigate }) {
  const [activeEvent, setActiveEvent] = useState(PRIMARY_EVENT);

  // Probe live event from backend API (GET /api/v1/events/1)
  useEffect(() => {
    let isMounted = true;
    fetchAuthoritativeEvent(1).then(liveEvent => {
      if (isMounted && liveEvent) {
        setActiveEvent(liveEvent);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="space-y-0">
      {/* 1. Event Hero Section */}
      <EventHero event={activeEvent} onNavigate={onNavigate} />

      {/* 2. Venue Overview & 3D Interactive Bowl */}
      <VenueOverview event={activeEvent} onNavigate={onNavigate} />

      {/* 3. Authoritative Ticket Categories & Pricing Tiers */}
      <TicketCategories tiers={activeEvent.tiers} onNavigate={onNavigate} />

      {/* 4. Programme Timeline & Venue Security Policies */}
      <EventDetails event={activeEvent} />

      {/* 5. Discover More Events Catalog */}
      <EventDiscovery onNavigate={onNavigate} />
    </div>
  );
}
