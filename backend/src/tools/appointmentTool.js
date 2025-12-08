import axios from "axios";
import { Tool } from "@langchain/core/tools";

export default class AppointmentTool extends Tool {
  name = "appointment_booking_tool";
  description =
    "Use this tool to book an appointment. It requires JSON input with: name, phone, email, datetime. Returns booking confirmation.";

  constructor() {
    super();
  }

  /** 
   * Input example:
   * {
   *   "name": "John Doe",
   *   "phone": "+919876543210",
   *   "email": "john@example.com",
   *   "datetime": "2025-01-20 16:00"
   * }
   */
  async _call(input) {
    try {
      const data = JSON.parse(input);

      const { name, phone, email, datetime } = data;

      if (!name || !phone || !email || !datetime) {
        return (
          "Missing required fields. Required fields: name, phone, email, datetime."
        );
      }

      // Hit backend API
      const response = await axios.post(
        "http://localhost:3000/booking", // <-- Your backend booking endpoint
        {
          name,
          phone,
          email,
          datetime,
        }
      );

      return `Booking Successful: ${JSON.stringify(response.data)}`;
    } catch (error) {
      console.error("AppointmentTool Error:", error.response?.data || error);

      return (
        "Failed to book appointment. Error: " +
        (error.response?.data?.message || error.message)
      );
    }
  }
}