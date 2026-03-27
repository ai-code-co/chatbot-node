import { checkSlotAvailability, bookAppointment } from "./src/services/calendarService.js";

import dotenv from "dotenv";
dotenv.config({ path: "./.env" });

async function runTests() {

  const testDatetime = "2025-01-28T11:00:00";

  try {
    // 1. Test slot availability
    const availability = await checkSlotAvailability(testDatetime);


    if (!availability.available) {

      return;
    }

    // 2. Test event booking
    const event = await bookAppointment({
      name: "Calendar Test User",
      phone: "9999999999",
      email: "test@example.com",
      datetime: testDatetime,
    });



  } catch (err) {
    console.error("\nERROR TESTING CALENDAR:", err.message);
  }
}

runTests();