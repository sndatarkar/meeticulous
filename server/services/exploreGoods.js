'use strict';
// exploreGoods: the courses and products guests can find in Explore, as entries for
// lib/exploreSearch.js (same shape as exploreController.toEntry).
//
// A paid item is listed only while its host can sell, because checkout refuses it
// otherwise. Nothing about KYC, GSTIN, files, videos or access links leaves this file.
const { supabaseAdmin } = require('../config/supabase');
const { readySellers } = require('./payoutEligibility');
const { loadHidden } = require('./searchControls');
const { closedHosts } = require('./hostPage');
const { loadTrustInputs } = require('./exploreTrustInputs');
const { trustOf } = require('../lib/exploreTrust');
const { norm, professionName } = require('../lib/exploreSearch');
const { PRODUCT_KINDS } = require('../lib/exploreTypes');

const CAP = 2000; // same ceiling as the services list
const HOST = 'name, username, profile_image, primary_category, role, is_verified, is_banned, bio, social_links, linkedin_verified_at, business_email_verified_at';

// Sales lift a listing by at most half, so they never beat a better word match.
const popularity = (sales) => 1 + Math.min(Number(sales) || 0, 10) / 20;

const readItems = (table, columns) => supabaseAdmin
  .from(table)
  .select(`id, host_id, slug, title, description, price, thumbnail_url, purchase_count, created_at, ${columns},
           profiles!${table}_host_id_fkey!inner(${HOST})`)
  .eq('is_active', true)
  .eq('profiles.role', 'host')
  .eq('profiles.is_verified', true)
  .eq('profiles.is_banned', false)
  .not('profiles.username', 'is', null)
  .limit(CAP);

function toEntry(table, row, profLabel, facts) {
  const host = row.profiles;
  const prof = host.primary_category || '';
  const price = Number(row.price) || 0;
  const description = row.short_description || row.description || '';
  const card = {
    id: row.id,
    slug: row.slug,
    title: row.title || '',
    description,
    price,
    currency: row.currency || 'INR', // courses have no currency column: always rupees
    coverImage: row.thumbnail_url || null,
    hostName: host.name || '',
    hostUsername: host.username,
    hostAvatar: host.profile_image || null,
    category: prof,
    profession: professionName(prof, profLabel),
    url: `/${host.username}/${table}/${row.slug}`,
  };
  if (table === 'courses') {
    card.lessonCount = row.course_lessons?.[0]?.count || 0;
    card.comparePrice = Number(row.compare_price) > price ? Number(row.compare_price) : null;
  } else {
    card.kind = PRODUCT_KINDS[row.type] ? row.type : 'other';
    card.kindLabel = PRODUCT_KINDS[card.kind];
  }
  return {
    card,
    eff: popularity(row.purchase_count),
    prof,
    profLabel: profLabel.get(prof) || '',
    svc: '',
    kind: card.kind,
    created: Date.parse(row.created_at) || 0,
    mode: null, // belongs to no place: city and mode never exclude it
    loc: '',
    city: '',
    title: norm(row.title),
    labels: norm([card.kindLabel, profLabel.get(prof), prof].join(' ')),
    host: norm(`${host.name || ''} ${host.username}`),
    desc: norm(`${row.short_description || ''} ${row.description || ''}`).slice(0, 2000),
    // Points only: the bio, links and verification dates behind them stay here.
    trust: trustOf({
      listing: {
        title: row.title, description: row.description || row.short_description, cover: row.thumbnail_url,
        category: card.kind || prof, createdAt: row.created_at,
      },
      host: {
        photo: host.profile_image, bio: host.bio, social: host.social_links,
        verified: Boolean(host.linkedin_verified_at || host.business_email_verified_at),
      },
      facts,
    }),
  };
}

async function load(table, columns) {
  const [items, professions, hidden, facts] = await Promise.all([
    readItems(table, columns),
    supabaseAdmin.from('categories').select('slug, label'),
    loadHidden(),
    loadTrustInputs(),
  ]);
  const itemType = table === 'courses' ? 'course' : 'product';
  if (items.error) throw items.error;
  const closed = await closedHosts();
  const rows = (items.data || []).filter((row) => row.slug && !hidden.has(`host:${row.host_id}`) && !closed.ids.has(row.host_id)
    && !hidden.has(`${itemType}:${row.id}`));
  const isPaid = (row) => Number(row.price) > 0;
  // A check that breaks hides paid items only; free ones need no check.
  const sellers = await readySellers(rows.filter(isPaid).map((row) => row.host_id)).catch(() => new Set());
  const profLabel = new Map((professions.data || []).map((r) => [r.slug, r.label]));
  return rows.filter((row) => !isPaid(row) || sellers.has(row.host_id)).map((row) => toEntry(table, row, profLabel, facts.get(`${itemType}:${row.id}`)));
}

const loadCourses = () => load('courses', 'compare_price, course_lessons(count)');
const loadProducts = () => load('products', 'short_description, type, currency');

module.exports = { loadCourses, loadProducts };
