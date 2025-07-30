import { LoanSchema } from './loan.schema';

describe('LoanSchema', () => {
  it('should be defined', () => {
    expect(new LoanSchema()).toBeDefined();
  });
});
