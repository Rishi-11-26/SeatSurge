import React, { useState } from 'react';
import { Ticket, X } from 'lucide-react';

export default function Footer({ onNavigate }) {
  const [modalDoc, setModalDoc] = useState(null); // 'terms' | 'privacy' | 'help' | null

  return (
    <footer className="border-t border-[#D8CEBF] bg-[#EAE3D6] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          {/* Brand */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-sm bg-[#E8472B] flex items-center justify-center text-white">
                <Ticket className="w-4 h-4 transform -rotate-12" />
              </div>
              <span className="font-editorial text-xl font-bold text-[#15130F]">
                Seat<span className="text-[#E8472B] italic font-normal">Surge</span>
              </span>
            </div>
            <p className="text-xs text-[#4A453D] max-w-sm">
              Your front-row pass to live concerts, stadium sports, and unforgettable nights.
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#4A453D]">
            {onNavigate && (
              <>
                <button onClick={() => onNavigate('landing')} className="hover:text-[#E8472B] transition-colors">
                  Events
                </button>
                <button onClick={() => onNavigate('seats')} className="hover:text-[#E8472B] transition-colors">
                  Seat Map
                </button>
              </>
            )}
            <button onClick={() => setModalDoc('terms')} className="hover:text-[#E8472B] transition-colors">
              Terms of Service
            </button>
            <button onClick={() => setModalDoc('privacy')} className="hover:text-[#E8472B] transition-colors">
              Privacy Policy
            </button>
            <button onClick={() => setModalDoc('help')} className="hover:text-[#E8472B] transition-colors">
              Help & Support
            </button>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#D8CEBF] flex flex-col sm:flex-row items-center justify-between text-xs text-[#706A61] gap-2">
          <span>© 2026 SeatSurge. All rights reserved.</span>
          <span>Instant Digital QR Tickets · Safe & Secure Checkout</span>
        </div>
      </div>

      {/* Terms / Privacy / Help Modal */}
      {modalDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalDoc(null)}
        >
          <div
            className="bg-[#F4EFE6] border border-[#D8CEBF] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D8CEBF] pb-3">
              <h3 className="font-editorial text-xl font-bold text-[#15130F]">
                {modalDoc === 'terms'
                  ? 'Terms of Service'
                  : modalDoc === 'privacy'
                  ? 'Privacy Policy'
                  : 'Help & Support'}
              </h3>
              <button
                onClick={() => setModalDoc(null)}
                className="p-1 rounded hover:bg-[#EAE3D6] text-[#4A453D]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalDoc === 'terms' && (
              <div className="text-xs text-[#4A453D] space-y-2.5 leading-relaxed">
                <p><strong>1. Ticket Reservations:</strong> Selected seats are temporarily held for 2 minutes during checkout. Uncompleted reservations are automatically released.</p>
                <p><strong>2. Booking Limits:</strong> Each order can include up to 6 tickets across any available section.</p>
                <p><strong>3. Entry & Verification:</strong> Digital QR passes are valid for single-time venue entry and are issued immediately after payment confirmation.</p>
              </div>
            )}

            {modalDoc === 'privacy' && (
              <div className="text-xs text-[#4A453D] space-y-2.5 leading-relaxed">
                <p><strong>1. Session Data:</strong> SeatSurge uses a temporary browser session identifier solely to protect your seat hold and queue position.</p>
                <p><strong>2. Payment Safety:</strong> This showcase uses a demo payment flow — no real card details are stored or charged.</p>
                <p><strong>3. Your Tickets:</strong> Booking references and QR passes are generated for your active session and downloadable for offline use.</p>
              </div>
            )}

            {modalDoc === 'help' && (
              <div className="text-xs text-[#4A453D] space-y-2.5 leading-relaxed">
                <p><strong>How to book:</strong> Pick your event, choose up to 6 seats on the interactive map, and click Proceed to Checkout.</p>
                <p><strong>Seat already taken?</strong> If another fan grabs a seat just before you, we’ll notify you right away so you can pick nearby seats.</p>
                <p><strong>Need your ticket again?</strong> Click Download Ticket on the confirmation screen to save a copy to your device.</p>
              </div>
            )}

            <div className="pt-2 text-right">
              <button
                onClick={() => setModalDoc(null)}
                className="px-4 py-2 bg-[#15130F] text-[#F4EFE6] rounded-lg text-xs font-semibold hover:bg-[#2A2620]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
