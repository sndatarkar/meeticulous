jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} }));
jest.mock('../../services/planService', () => ({ getPlan: jest.fn() }));

const { requireCrm } = require('../../middleware/planMiddleware');

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe('requireCrm (Studio gate)', () => {
  test('Studio (limits.crm=-1) → next()', async () => {
    const next = jest.fn();
    const res = mockRes();
    await requireCrm({ vendorPlan: 'professional', vendorPlanData: { limits: { crm: -1 } } }, res, next);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  test('Supreme (limits.crm=-1) → next()', async () => {
    const next = jest.fn();
    await requireCrm({ vendorPlan: 'supreme', vendorPlanData: { limits: { crm: -1 } } }, mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  test('free Starter (limits.crm=10, capped view) → next()', async () => {
    const next = jest.fn();
    const res = mockRes();
    await requireCrm({ vendorPlan: 'free', vendorPlanData: { limits: { crm: 10 } } }, res, next);
    expect(next).toHaveBeenCalled();       // a positive cap now grants access; the cap itself is enforced in crmService
    expect(res.status).not.toHaveBeenCalled();
  });

  test('Starter (limits.crm=0) → 403 upgrade_required', async () => {
    const next = jest.fn();
    const res = mockRes();
    await requireCrm({ vendorPlan: 'starter', vendorPlanData: { limits: { crm: 0 } } }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ upgrade_required: true }));
  });

  test('absent limits.crm → blocked (fail closed)', async () => {
    const next = jest.fn();
    const res = mockRes();
    await requireCrm({ vendorPlan: 'creator', vendorPlanData: { limits: {} } }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});

// Audit B review: when attachPlan fell back to FREE without plan data, the CRM
// controller read limits.crm as absent → uncapped. requireCrm must leave the plan
// data it fetched on the request so every handler sees the cap.
test('stores the fetched plan data on the request', async () => {
  const planService = require('../../services/planService');
  planService.getPlan.mockResolvedValueOnce({ limits: { crm: 50 } });
  const req = { vendorPlan: 'free' };
  const next = jest.fn();
  await requireCrm(req, mockRes(), next);
  expect(next).toHaveBeenCalled();
  expect(req.vendorPlanData).toEqual({ limits: { crm: 50 } });
});
