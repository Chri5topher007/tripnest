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
    if (!authorization) throw new Error("Please sign in to send the booking email.");

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!supabaseUrl || !supabaseAnonKey || !resendApiKey) {
      throw new Error("Email service is not configured. Check Supabase function secrets.");
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user?.email) throw new Error("Could not verify the signed-in user's email.");

    const body = await req.json();
    const bookingReference = String(body.booking_reference ?? "").trim();
    if (!bookingReference) throw new Error("Booking reference is required.");

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("booking_reference,attendee_count,total_amount,booking_status,event:events(title,location,start_date),tickets(attendee_name,qr_token)")
      .eq("booking_reference", bookingReference)
      .eq("user_id", authData.user.id)
      .single();

    if (bookingError || !booking) throw new Error("Booking not found for this account.");

    const event = Array.isArray(booking.event) ? booking.event[0] : booking.event;
    const tickets = Array.isArray(booking.tickets) ? booking.tickets : [];
    const ticketRows = tickets.map((ticket: { attendee_name?: string; qr_token?: string }) =>
      `<tr><td style="padding:10px;border-bottom:1px solid #e5e7eb">${escapeHtml(ticket.attendee_name)}</td><td style="padding:10px;border-bottom:1px solid #e5e7eb;font-family:monospace;word-break:break-all">${escapeHtml(ticket.qr_token)}</td></tr>`
    ).join("");

    const eventDate = event?.start_date
      ? new Date(event.start_date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })
      : "To be announced";
    const amount = Number(booking.total_amount || 0) === 0
      ? "Free"
      : "₹" + Number(booking.total_amount).toLocaleString("en-IN");

    const html = `<!doctype html><html><body style="margin:0;background:#f4f7f6;font-family:Arial,sans-serif;color:#183b35">
      <div style="max-width:620px;margin:24px auto;background:#fff;border-radius:14px;overflow:hidden">
        <div style="background:#123b35;color:#fff;padding:24px"><h1 style="margin:0">TROYATRUNE</h1><p style="margin:8px 0 0">Your booking is confirmed</p></div>
        <div style="padding:24px">
          <h2 style="margin-top:0">${escapeHtml(event?.title || "TROYATRUNE experience")}</h2>
          <p><strong>Booking reference:</strong> ${escapeHtml(booking.booking_reference)}</p>
          <p><strong>Location:</strong> ${escapeHtml(event?.location || "Not specified")}</p>
          <p><strong>Date:</strong> ${escapeHtml(eventDate)}</p>
          <p><strong>Amount:</strong> ${escapeHtml(amount)}</p>
          <h3>Your ticket codes</h3>
          <p>Keep these codes safe. Open My Bookings in TROYATRUNE to display each ticket's QR code at entry.</p>
          <table style="width:100%;border-collapse:collapse"><thead><tr><th align="left" style="padding:10px">Attendee</th><th align="left" style="padding:10px">Ticket code</th></tr></thead><tbody>${ticketRows}</tbody></table>
          <p style="margin-top:24px"><a href="https://www.troyatrune.in/my-bookings.html" style="display:inline-block;background:#1f6657;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">View my QR tickets</a></p>
          <p style="font-size:12px;color:#64748b">If you did not make this booking, please contact TROYATRUNE support.</p>
        </div>
      </div></body></html>`;

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "TROYATRUNE <onboarding@resend.dev>",
        to: [authData.user.email],
        subject: `TROYATRUNE booking confirmed — ${booking.booking_reference}`,
        html,
      }),
    });

    const resendResult = await resendResponse.json();
    if (!resendResponse.ok) {
      return new Response(JSON.stringify({ error: resendResult.message || "Email could not be sent.", provider: resendResult }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, email: authData.user.email, id: resendResult.id }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected error" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
