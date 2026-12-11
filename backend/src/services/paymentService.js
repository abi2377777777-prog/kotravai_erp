/**
 * PaymentService interface / strategy pattern.
 * Currently defaults to SkippedPaymentService ("skipped") so a real gateway
 * (e.g. Razorpay, Stripe) can be plugged in later without changing callers.
 */
class PaymentServiceInterface {
  // eslint-disable-next-line no-unused-vars
  async processPayment(_payload) {
    throw new Error('processPayment() must be implemented by a PaymentService provider');
  }

  // eslint-disable-next-line no-unused-vars
  async verifyPayment(_referenceId) {
    throw new Error('verifyPayment() must be implemented by a PaymentService provider');
  }

  // eslint-disable-next-line no-unused-vars
  async refundPayment(_referenceId, _amount) {
    throw new Error('refundPayment() must be implemented by a PaymentService provider');
  }
}

class SkippedPaymentService extends PaymentServiceInterface {
  async processPayment({ amount = 0, currency = 'INR', entityType = '', entityId = '' } = {}) {
    return {
      paymentStatus: 'skipped',
      provider: 'skipped_stub',
      referenceId: null,
      amount,
      currency,
      entityType,
      entityId,
      recordedAt: new Date(),
    };
  }

  async verifyPayment(referenceId) {
    return {
      verified: true,
      paymentStatus: 'skipped',
      provider: 'skipped_stub',
      referenceId: referenceId || null,
    };
  }

  async refundPayment(referenceId, amount = 0) {
    return {
      refunded: false,
      paymentStatus: 'skipped',
      provider: 'skipped_stub',
      referenceId: referenceId || null,
      amount,
    };
  }
}

const paymentService = new SkippedPaymentService();

module.exports = {
  PaymentServiceInterface,
  SkippedPaymentService,
  paymentService,
};
