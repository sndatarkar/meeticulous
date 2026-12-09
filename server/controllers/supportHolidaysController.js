'use strict';

// Admin-editable support holidays (audit M7). Writes refresh the supportHours cache
// before responding so this instance reflects the change immediately.

const { safeError } = require('../utils/httpError');
const { supabaseAdmin } = require('../config/supabase');
const { refreshHolidays } = require('../utils/supportHours');

const NO_TABLE = 'Support holidays need migration v3.242.';
const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

const list = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('support_holidays').select('date, label').order('date');
    if (error) throw error;
    res.json({ holidays: data || [] });
  } catch (e) { if (e.code === '42P01') return res.status(409).json({ message: NO_TABLE }); safeError(res, e); }
};

const add = async (req, res) => {
  try {
    const { date } = req.body || {};
    const label = String(req.body?.label ?? '').trim();
    if (!validDate(date)) return res.status(400).json({ message: 'Date must be a real YYYY-MM-DD date.' });
    if (label.length > 60) return res.status(400).json({ message: 'Label must be 60 characters or fewer.' }); // blank is fine: the page shows the date
    const { error } = await supabaseAdmin.from('support_holidays').insert({ date, label });
    if (error) throw error;
    await refreshHolidays();
    res.status(201).json({ holiday: { date, label } });
  } catch (e) {
    if (e.code === '42P01') return res.status(409).json({ message: NO_TABLE });
    if (e.code === '23505') return res.status(409).json({ message: 'That date is already a holiday.' });
    safeError(res, e);
  }
};

const remove = async (req, res) => {
  try {
    if (!validDate(req.params.date)) return res.status(400).json({ message: 'Date must be a real YYYY-MM-DD date.' });
    const { error } = await supabaseAdmin.from('support_holidays').delete().eq('date', req.params.date);
    if (error) throw error;
    await refreshHolidays();
    res.status(204).end();
  } catch (e) { if (e.code === '42P01') return res.status(409).json({ message: NO_TABLE }); safeError(res, e); }
};

module.exports = { list, add, remove };
