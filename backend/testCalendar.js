import { checkSlotAvailability, bookAppointment } from "./src/services/calendarService.js";

import dotenv from "dotenv";
dotenv.config({ path: "./.env" });

async function runTests() {
  console.log("\n=== Testing Calendar OAuth ===");

  const testDatetime = "2025-01-28T11:00:00";

  try {
    // 1. Test slot availability
    const availability = await checkSlotAvailability(testDatetime);
    console.log("\nSlot availability:", availability);

    if (!availability.available) {
      console.log("\nSlot is NOT available. Cannot book test event.\n");
      return;
    }

    // 2. Test event booking
    const event = await bookAppointment({
      name: "Calendar Test User",
      phone: "9999999999",
      email: "test@example.com",
      datetime: testDatetime,
    });

    console.log("\nEvent created successfully:");
    console.log(event);
  } catch (err) {
    console.error("\nERROR TESTING CALENDAR:", err.message);
  }
}

runTests();