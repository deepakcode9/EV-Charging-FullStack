// Actual confirmation/cancellation delivery belongs exclusively to the protected Express booking API.

export interface BookingEmailData {
  userEmail: string;
  userName: string;
  stationName: string;
  stationLocation: string;
  bookingTime: string;
  duration: number;
  estimatedCost: string;
  bookingId: string;
  status: 'confirmed' | 'cancelled';
}

/** @deprecated Create/cancel bookings through the authenticated backend instead. */
export async function sendBookingNotification(_data: BookingEmailData): Promise<void> {
  throw new Error('Booking emails are sent only by the authenticated booking API. A client-side preview is not proof of delivery.');
}
const escapeHtml=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Format email as HTML for better presentation
export function generateBookingEmailHtml(data: BookingEmailData): string {
  data={...data,userName:escapeHtml(data.userName),stationName:escapeHtml(data.stationName),stationLocation:escapeHtml(data.stationLocation),bookingTime:escapeHtml(data.bookingTime),estimatedCost:escapeHtml(data.estimatedCost),bookingId:escapeHtml(data.bookingId),duration:Number.isFinite(data.duration)?data.duration:0};
  const isConfirmed = data.status === 'confirmed';
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5; margin: 0; padding: 20px;">
  <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    <div style="background: ${isConfirmed ? 'linear-gradient(135deg, #22c55e, #16a34a)' : 'linear-gradient(135deg, #ef4444, #dc2626)'}; padding: 30px; text-align: center;">
      <div style="font-size: 48px;">${isConfirmed ? '✅' : '❌'}</div>
      <h1 style="color: white; margin: 10px 0 0; font-size: 24px;">Booking ${isConfirmed ? 'Confirmed' : 'Cancelled'}</h1>
    </div>
    <div style="padding: 30px;">
      <p style="color: #374151; font-size: 16px;">Dear ${data.userName},</p>
      <p style="color: #6b7280; font-size: 14px;">${isConfirmed ? 'Your EV charging slot has been confirmed!' : 'Your EV charging booking has been cancelled.'}</p>
      <div style="background: #f9fafb; border-radius: 12px; padding: 20px; margin: 20px 0;">
        <div style="display: flex; align-items: center; margin-bottom: 12px;"><span style="margin-right: 8px;">📍</span><div><strong>Station:</strong><br/>${data.stationName}</div></div>
        <div style="display: flex; align-items: center; margin-bottom: 12px;"><span style="margin-right: 8px;">📌</span><div><strong>Location:</strong><br/>${data.stationLocation}</div></div>
        <div style="display: flex; align-items: center; margin-bottom: 12px;"><span style="margin-right: 8px;">📅</span><div><strong>Date & Time:</strong><br/>${data.bookingTime}</div></div>
        ${isConfirmed ? `
        <div style="display: flex; align-items: center; margin-bottom: 12px;"><span style="margin-right: 8px;">⏱️</span><div><strong>Duration:</strong><br/>${data.duration} minutes</div></div>
        <div style="display: flex; align-items: center; margin-bottom: 12px;"><span style="margin-right: 8px;">💰</span><div><strong>Estimated Cost:</strong><br/>₹${data.estimatedCost}</div></div>
        ` : ''}
        <div style="display: flex; align-items: center;"><span style="margin-right: 8px;">🔖</span><div><strong>Booking ID:</strong><br/><code style="font-size: 12px; background: #e5e7eb; padding: 2px 6px; border-radius: 4px;">${data.bookingId}</code></div></div>
      </div>
      ${isConfirmed ? '<p style="color: #6b7280; font-size: 14px;">Please arrive 5 minutes before your scheduled time.</p>' : '<p style="color: #6b7280; font-size: 14px;">If this was unintentional, you can rebook at any time.</p>'}
    </div>
    <div style="background: #f9fafb; padding: 16px; text-align: center; border-top: 1px solid #e5e7eb;">
      <p style="color: #9ca3af; font-size: 12px; margin: 0;">⚡ EV Charge - Smart EV Charging Management</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}
