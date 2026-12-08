import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char] as string));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Please sign in to send the organizer notification.");

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !resendApiKey) {
      throw new Error("Organizer email service is not configured. Check Supabase function secrets.");
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) throw new Error("Could not verify the signed-in user.");

    const body = await req.json();
    const bookingReference = String(body.booking_reference ?? "").trim();
    if (!bookingReference) throw new Error("Booking reference is required.");

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: booking, error: bookingError } = await admin
      .from("bookings")
      .select("id,user_id,event_id,booking_reference,attendee_count,total_amount,created_at")
      .eq("booking_reference", bookingReference)
      .eq("user_id", authData.user.id)
      .single();
    if (bookingError || !booking) throw new Error("Booking not found for this account.");

    const { data: event, error: eventError } = await admin
      .from("events")
      .select("title,location,start_date,organizer_id")
      .eq("id", booking.event_id)
      .single();
    if (eventError || !event?.organizer_id) throw new Error("The organizer for this booking could not be found.");

    const { data: organizer, error: organizerError } = await admin
      .from("organizers")
      .select("user_id,contact_email,organization_name")
      .eq("id", event.organizer_id)
      .single();
    if (organizerError || !organizer?.user_id) throw new Error("Organizer account details could not be found.");

    let recipient = String(organizer.contact_email || "").trim();
    if (!recipient) {
      const { data: organizerAuth, error: organizerAuthError } = await admin.auth.admin.getUserById(organizer.user_id);
      if (organizerAuthError) throw new Error("Could not retrieve the organizer email address.");
      recipient = String(organizerAuth.user?.email || "").trim();
    }
    if (!recipient) throw new Error("The organizer account has no email address.");
    if (organizer.user_id === authData.user.id) {
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "Organizer and booker are the same account." }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const eventDate = event.start_date
      ? new Date(event.start_date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })
      : "To be announced";
    const amount = Number(booking.total_amount || 0) === 0
      ? "Free"
      : "₹" + Number(booking.total_amount).toLocaleString("en-IN");
    const attendeeCount = Number(booking.attendee_count || 1);
    const bookingDate = booking.created_at
      ? new Date(booking.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })
      : "Not available";

    const html = \`<!doctype html><html><body style="margin:0;background:#f4f7f6;font-family:Arial,sans-serif;color:#183b35">
      <div style="max-width:620px;margin:24px auto;background:#fff;border-radius:14px;overflow:hidden">
        <div style="background:#123b35;color:#fff;padding:24px"><h1 style="margin:0">TripNest</h1><p style="margin:8px 0 0">You have received a new booking</p></div>
        <div style="padding:24px">
          <h2 style="margin-top:0">New booking for \${escapeHtml(event.title || "your TripNest experience")}</h2>
          <p>A user has booked your trip/event.</p>
          <p><strong>Booking reference:</strong> \${escapeHtml(booking.booking_reference)}</p>
          <p><strong>Trip / Event:</strong> \${escapeHtml(event.title || "Not specified")}</p>
          <p><strong>Location:</strong> \${escapeHtml(event.location || "Not specified")}</p>
          <p><strong>Trip date:</strong> \${escapeHtml(eventDate)}</p>
          <p><strong>Booking received:</strong> \${escapeHtml(bookingDate)}</p>
          <p><strong>Number of attendees:</strong> \${escapeHtml(attendeeCount)}</p>
          <p><strong>Booking amount:</strong> \${escapeHtml(amount)}</p>
          <p style="font-size:13px;color:#64748b">Sign in to your TripNest Organizer Dashboard to view your booking details.</p>
        </div>
      </div></body></html>\`;

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: \`Bearer \${resendApiKey}\`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "TripNest <onboarding@resend.dev>",
        to: [recipient],
        subject: \`New booking received — \${event.title || "TripNest"}\`,
        html,
      }),
    });
    const resendResult = await resendResponse.json();
    if (!resendResponse.ok) {
      return new Response(JSON.stringify({ error: resendResult.message || "Organizer email could not be sent." }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, email: recipient, id: resendResult.id }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected error" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
