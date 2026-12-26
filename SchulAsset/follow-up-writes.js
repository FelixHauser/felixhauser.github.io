// Follow-up writes — the steps that come after the main record of an action was saved
// (history row, iPad status, ...). Used by the admin area and the student portal.
//
// supabase-js does not throw when a write fails, it returns { error }. The functions here
// check that, try a failed step once more, and return { ok, step } so that the caller can
// tell the user. `step` is a short key; the texts live in admin.js and translations.js.

const FOLLOW_UP_RETRY_MS = 1000;

// Runs one step: `fn` returns a Supabase answer ({ error, ... }). Never throws.
async function runFollowUp(step, fn) {
  let error = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) await new Promise(resolve => setTimeout(resolve, FOLLOW_UP_RETRY_MS));
    try {
      error = (await fn())?.error ?? null;
    } catch (e) {
      error = e;
    }
    if (!error) return { ok: true, step };
  }
  console.error(`Follow-up step "${step}" failed:`, error);
  return { ok: false, step };
}

// Adds a row to the append-only history.
// The id is created here, once for both attempts: if the first attempt was stored but its
// answer got lost, the second one is refused as a duplicate (23505). That means "saved".
function addHistory(row) {
  const id = crypto.randomUUID();
  return runFollowUp('history', async () => {
    const { error } = await supabase.from('ipad_history').insert({ id, ...row });
    return { error: error?.code === '23505' ? null : error };
  });
}

// Changes the status of an iPad. An update that RLS does not allow returns no error but
// changes no row, so the changed row is read back and an empty answer counts as failed.
function saveIpadStatus(step, ipadId, status) {
  return runFollowUp(step, async () => {
    const { data, error } = await supabase.from('ipads').update({ status }).eq('id', ipadId).select('id');
    if (error) return { error };
    return { error: data?.length ? null : new Error('No row was changed') };
  });
}
