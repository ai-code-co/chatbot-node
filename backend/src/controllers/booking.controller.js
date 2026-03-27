import { checkSlotAvailability, bookAppointment } from "../services/calendarService.js";
import { sendEmail } from "../tools/gmailTools.js"; // adjust import if your gmail tool name differs

/**
 * Controller to handle appointment booking
 * Expected req.body:
 * {
 *   name: string,
 *   phone: string,
 *   email: string,
 *   datetime: string (ISO),
 * }
 */
export const createBooking = async (req, res) => {
  try {
    const { name, phone, email, datetime } = req.body;
    const durationMinutes = 60; // fixed 1-hour duration

    // Enforce booking time window: 09:00–18:00
    const bookingDate = new Date(datetime);
    const hour = bookingDate.getHours();

    if (hour < 9 || hour >= 18) {
      return res.status(400).json({
        success: false,
        message: "Appointments can only be booked between 09:00 and 18:00.",
      });
    }

    if (!name || !phone || !email || !datetime) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: name, phone, email, datetime.",
      });
    }

    // 1. Check slot availability
    const { available, conflictingEvents } = await checkSlotAvailability(datetime, durationMinutes);

    if (!available) {
      return res.status(409).json({
        success: false,
        message: "Selected slot is not available.",
        conflicts: conflictingEvents,
      });
    }

    // 2. Book appointment
    const event = await bookAppointment({ name, phone, email, datetime, durationMinutes });

    // 3. Send confirmation email
    const subject = "Your Appointment is Confirmed";
    const text = `
Hello ${name},

Your appointment has been successfully scheduled.

📅 Date & Time: ${datetime}
📍 Booking Reference: ${event.id}

If you need to reschedule, simply reply to this email.

Regards,
Admin Receptionist Bot
`;

    await sendEmail({
      to: email,
      subject,
      text,
    });

    // 4. Send response to frontend/chatbot
    return res.status(200).json({
      success: true,
      message: "Appointment booked successfully and confirmation email sent.",
      event,
    });

  } catch (error) {
    console.error("Booking Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while booking appointment.",
      error: error.message,
    });
  }
};
