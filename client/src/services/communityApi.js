// /api/community client. Every call goes through the shared axios instance (auth header,
// 401 refresh, GET-only retry) and resolves to the response body. Errors keep axios's
// shape: `err.response.status` + `err.response.data = {code, message}`.
import API from './api';

const body = (p) => p.then((r) => r.data);
const page = (cursor) => (cursor ? { cursor } : {});

// Reads (optional auth; 404 = community gate closed for this viewer)
export const getSpaces = () => body(API.get('/community/spaces'));
export const getFeed = ({ tab = 'everyone', cursor } = {}) => body(API.get('/community/feed', { params: { tab, ...page(cursor) } }));
export const searchPosts = ({ q, cursor } = {}) => body(API.get('/community/search', { params: { q, ...page(cursor) } }));
export const getSpaceThreads = ({ key, cursor } = {}) => body(API.get(`/community/spaces/${encodeURIComponent(key)}/threads`, { params: page(cursor) }));
export const getTags = () => body(API.get('/community/tags'));
export const getMentions = ({ cursor } = {}) => body(API.get('/community/mentions', { params: page(cursor) }));
export const getTagThreads = ({ tag, cursor } = {}) => body(API.get(`/community/tags/${encodeURIComponent(tag)}/threads`, { params: page(cursor) }));
export const getItem = (slug) => body(API.get(`/community/items/${encodeURIComponent(slug)}`));
export const getComments = ({ slug, cursor } = {}) => body(API.get(`/community/items/${encodeURIComponent(slug)}/comments`, { params: page(cursor) }));
export const getMe = () => body(API.get('/community/me'));
export const getMyCard = () => body(API.get('/community/me/card'));
export const searchMentions = (q) => body(API.get('/community/mention-suggest', { params: q ? { q } : {} }));
export const updateCommunityPrefs = (patch) => body(API.patch('/community/prefs', patch));
// A host's public activity feed → { posts, comments }. 404 = community gate closed.
export const getAuthorActivity = (userId) => body(API.get(`/community/users/${encodeURIComponent(userId)}/activity`));
// A team member's month → { month, days: [{ day, posts, replies, items }], total }. No month = the last one they were seen in.
export const getTeamMonth = (slug, month) => body(API.get(`/community/team/${encodeURIComponent(slug)}`, { params: month ? { month } : {} }));
export const getTeamBadges = (slug) => body(API.get(`/vendors/${encodeURIComponent(slug)}/badges`));
export const getLinkPreview = (url) => body(API.get('/community/link-preview', { params: { url } }));

// Writes (logged in; COMMUNITY_TERMS_REQUIRED until acceptTerms)
export const acceptTerms = () => body(API.post('/community/terms'));
export const createItem = (payload) => body(API.post('/community/items', payload));
export const updateItem = (id, patch) => body(API.patch(`/community/items/${id}`, patch));
export const deleteItem = (id) => body(API.delete(`/community/items/${id}`));
export const createComment = (itemId, payload) => body(API.post(`/community/items/${itemId}/comments`, payload));
export const updateComment = (id, patch) => body(API.patch(`/community/comments/${id}`, patch));
export const deleteComment = (id) => body(API.delete(`/community/comments/${id}`));
export const acceptAnswer = (itemId, commentId) => body(API.post(`/community/items/${itemId}/accept`, { comment_id: commentId }));
export const votePoll = (itemId, optionId) => body(API.post(`/community/items/${itemId}/vote`, { option_id: optionId }));
export const like = (targetType, id) => body(API.post('/community/reactions', { target_type: targetType, target_id: id }));
export const unlike = (targetType, id) => body(API.delete('/community/reactions', { data: { target_type: targetType, target_id: id } }));
export const report = (payload) => body(API.post('/community/reports', payload));
export const savePost = (postId) => body(API.post('/community/saves', { post_id: postId }));
export const unsavePost = (postId) => body(API.delete('/community/saves', { data: { post_id: postId } }));
export const blockMember = (targetId) => body(API.post('/community/blocks', { target_id: targetId }));
export const unblockMember = (targetId) => body(API.delete('/community/blocks', { data: { target_id: targetId } }));

// Admin moderation (/admin paths get the admin key from the api.js interceptor).
export const adminGetReports = ({ status = 'open', limit } = {}) => body(API.get('/admin/community/reports', { params: { status, ...(limit && { limit }) } }));
export const adminResolveReport = (id, status, note) => body(API.post(`/admin/community/reports/${id}/resolve`, { status, ...(note && { note }) }));
export const adminSearchContent = ({ q, type = 'posts', status, cursor } = {}) => body(API.get('/admin/community/content', { params: { type, ...(q && { q }), ...(status && { status }), ...page(cursor) } }));
export const adminModerate = (type, id, action, note) => body(API.post(`/admin/community/content/${type}/${id}/moderate`, { action, ...(note && { note }) }));
export const adminPin = (id, pinned) => body(API.post(`/admin/community/content/posts/${id}/pin`, { pinned }));
export const adminGetMembers = (q) => body(API.get('/admin/community/members', { params: q ? { q } : {} }));
export const adminPatchMember = (userId, patch) => body(API.patch(`/admin/community/members/${userId}`, patch));
export const adminGetTithiIdeas = () => body(API.get('/admin/community/tithi-ideas'));
export const adminSaveTithiIdeas = (ideas, before) => body(API.put('/admin/community/tithi-ideas', { ideas, before }));
export const adminPatchSpace = (key, patch) => body(API.patch(`/admin/community/spaces/${encodeURIComponent(key)}`, patch));
