import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function isValidPin(submittedPin) {
  const expected = process.env.DEV_CONSOLE_PIN || '';
  if (!submittedPin || !expected) return false;
  const a = Buffer.from(String(submittedPin), 'utf8');
  const b = Buffer.from(String(expected), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

export async function POST(request) {
  try {
    const { pin, action, payload = {} } = await request.json();

    if (!isValidPin(pin)) {
      return NextResponse.json({ error: 'Invalid Developer PIN.' }, { status: 401 });
    }

    const supabase = getAdminSupabase();

    if (action === 'verify') return NextResponse.json({ ok: true });

    if (action === 'load') {
      const [instRes, payRes] = await Promise.all([
        supabase.rpc('get_developer_institutes_by_pin', { p_pin: pin }),
        supabase.rpc('get_developer_payments_by_pin', { p_pin: pin }),
      ]);
      if (instRes.error || payRes.error) {
        return NextResponse.json(
          { error: instRes.error?.message || payRes.error?.message },
          { status: 400 }
        );
      }
      return NextResponse.json({
        institutes: instRes.data || [],
        payments: payRes.data || [],
      });
    }

    if (action === 'extend') {
      const { error } = await supabase.rpc('admin_extend_subscription_pin', {
        p_pin: pin,
        p_institute_id: payload.instituteId,
        p_days: payload.days,
        p_reason: payload.reason || `Extended +${payload.days} days`,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === 'set_status') {
      const { error } = await supabase.rpc('admin_set_subscription_status_pin', {
        p_pin: pin,
        p_institute_id: payload.instituteId,
        p_status: payload.status,
        p_reason: payload.reason || `Set status to ${payload.status}`,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === 'activate_plan') {
      const { error } = await supabase.rpc('admin_verify_and_activate_plan_pin', {
        p_pin: pin,
        p_institute_id: payload.instituteId,
        p_plan_id: payload.planId,
        p_billing_cycle: payload.billingCycle,
        p_amount_pkr: payload.amountPkr,
        p_method: payload.method,
        p_reference_no: payload.referenceNo,
        p_payment_id: payload.paymentId,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete_payments') {
      const ids = payload.paymentIds || [];
      const { error: rpcErr } = await supabase.rpc('admin_delete_payments_pin', {
        p_pin: pin,
        p_payment_ids: ids,
      });
      if (rpcErr) {
        const { error: delErr } = await supabase.from('payments').delete().in('id', ids);
        if (delErr) return NextResponse.json({ error: delErr.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Server error.' }, { status: 500 });
  }
}