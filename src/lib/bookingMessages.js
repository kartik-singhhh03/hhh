export const nightsText = (nights, fallback) => (Number.isSafeInteger(nights) ? `${nights} night${nights === 1 ? "" : "s"}` : fallback);

/** What a booking problem means, in the visitor's words. */
export function describeProblem({ code, details }, maxGuests, fallback) {
  switch (code) {
    case "INVALID_STAY_DATES": return "Please choose a departure date after your arrival date.";
    case "ARRIVAL_IN_PAST": return "The arrival date has already passed. Please choose a later date.";
    case "INVALID_GUEST_COUNT": return "Please choose how many guests are staying.";
    case "TOO_MANY_GUESTS": return maxGuests ? `This home hosts up to ${maxGuests} guests.` : "This home cannot host that many guests.";
    case "OUTSIDE_BOOKING_WINDOW": return "These dates are too far ahead to book. Please choose earlier dates.";
    case "DATES_UNAVAILABLE": return "These dates are not available. Please choose different dates.";
    case "CHECK_IN_NOT_ALLOWED": return "A stay cannot start on this date. Please choose a different arrival date.";
    case "MINIMUM_STAY_NOT_MET": return `The minimum stay for these dates is ${nightsText(details?.minimumNights, "longer")}.`;
    case "MAXIMUM_STAY_EXCEEDED": return `The maximum stay for these dates is ${nightsText(details?.maximumNights, "shorter")}.`;
    case "QUOTE_REFUSED": return "This stay can't be booked online. Please try other dates.";
    case "PROPERTY_NOT_FOUND": return "This home is no longer available.";
    case "RATE_LIMITED": return "You've checked many dates in a short time. Please wait a minute and try again.";
    default: return fallback;
  }
}
