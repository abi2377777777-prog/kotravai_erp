const MESSAGES = {
  // General & Validation
  VALIDATION_ERROR: {
    en: 'Validation failed. Please check your input fields.',
    ta: 'சரிபார்ப்பு தோல்வியடைந்தது. உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.',
  },
  INTERNAL_ERROR: {
    en: 'An unexpected server error occurred.',
    ta: 'எதிர்பாராத சேவையக பிழை ஏற்பட்டது.',
  },
  NOT_FOUND: {
    en: 'Requested resource was not found.',
    ta: 'கோரப்பட்ட தகவல் கிடைக்கவில்லை.',
  },
  RATE_LIMIT_EXCEEDED: {
    en: 'Too many requests. Please try again later.',
    ta: 'அதிகப்படியான கோரிக்கைகள். சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.',
  },

  // Auth
  UNAUTHORIZED: {
    en: 'Authentication required. Please provide a valid token.',
    ta: 'அங்கீகாரம் தேவை. சரியான டோக்கனை வழங்கவும்.',
  },
  FORBIDDEN: {
    en: 'You do not have permission to perform this action.',
    ta: 'இந்தச் செயலைச் செய்ய உங்களுக்கு அனுமதி இல்லை.',
  },
  INVALID_CREDENTIALS: {
    en: 'Invalid login credentials.',
    ta: 'தவறான உள்நுழைவு விவரங்கள்.',
  },
  ACCOUNT_INACTIVE: {
    en: 'This account is currently inactive.',
    ta: 'இந்தக் கணக்கு தற்போது செயல்பாட்டில் இல்லை.',
  },
  EMAIL_ALREADY_EXISTS: {
    en: 'An account with this email already exists.',
    ta: 'இந்த மின்னஞ்சலில் ஏற்கனவே ஒரு கணக்கு உள்ளது.',
  },
  COMPANY_REGISTERED: {
    en: 'Company registered successfully.',
    ta: 'நிறுவனம் வெற்றிகரமாக பதிவு செய்யப்பட்டது.',
  },
  CUSTOMER_REGISTERED: {
    en: 'Customer registered successfully.',
    ta: 'வாடிக்கையாளர் வெற்றிகரமாக பதிவு செய்யப்பட்டார்.',
  },
  AUTH_LOGIN_SUCCESS: {
    en: 'Logged in successfully.',
    ta: 'வெற்றிகரமாக உள்நுழைந்துள்ளீர்கள்.',
  },
  PROFILE_FETCHED: {
    en: 'Profile retrieved successfully.',
    ta: 'சுயவிவரம் வெற்றிகரமாக பெறப்பட்டது.',
  },
  LANGUAGE_UPDATED: {
    en: 'Preferred language updated successfully.',
    ta: 'விருப்பமான மொழி வெற்றிகரமாக புதுப்பிக்கப்பட்டது.',
  },

  // Company & Products
  COMPANY_UPDATED: {
    en: 'Company profile updated successfully.',
    ta: 'நிறுவன விவரங்கள் வெற்றிகரமாக புதுப்பிக்கப்பட்டன.',
  },
  COMPANY_PRODUCT_CREATED: {
    en: 'Company product created successfully.',
    ta: 'நிறுவன தயாரிப்பு வெற்றிகரமாக சேர்க்கப்பட்டது.',
  },
  COMPANY_PRODUCT_UPDATED: {
    en: 'Company product updated successfully.',
    ta: 'நிறுவன தயாரிப்பு வெற்றிகரமாக புதுப்பிக்கப்பட்டது.',
  },
  COMPANY_PRODUCT_DELETED: {
    en: 'Company product removed successfully.',
    ta: 'நிறுவன தயாரிப்பு வெற்றிகரமாக நீக்கப்பட்டது.',
  },

  // Stock Requests (Flow 1)
  STOCK_REQUEST_CREATED: {
    en: 'Raw material request submitted to company.',
    ta: 'மூலப்பொருள் கோரிக்கை நிறுவனத்திற்கு அனுப்பப்பட்டது.',
  },
  STOCK_REQUEST_ACCEPTED: {
    en: 'Request accepted and stock transferred.',
    ta: 'கோரிக்கை ஏற்கப்பட்டது, சரக்கு மாற்றப்பட்டது.',
  },
  STOCK_REQUEST_PARTIALLY_ACCEPTED: {
    en: 'Request partially accepted with adjusted quantities and stock transferred.',
    ta: 'கோரிக்கை பகுதியாக ஏற்கப்பட்டு சரிசெய்யப்பட்ட அளவுடன் சரக்கு மாற்றப்பட்டது.',
  },
  STOCK_REQUEST_REJECTED: {
    en: 'Raw material request rejected.',
    ta: 'மூலப்பொருள் கோரிக்கை நிராகரிக்கப்பட்டது.',
  },
  STOCK_REQUEST_ALREADY_PROCESSED: {
    en: 'This stock request has already been processed.',
    ta: 'இந்த சரக்கு கோரிக்கை ஏற்கனவே பரிசீலிக்கப்பட்டுவிட்டது.',
  },
  INSUFFICIENT_COMPANY_STOCK: {
    en: 'Insufficient company stock for one or more requested items.',
    ta: 'ஒன்று அல்லது அதற்கு மேற்பட்ட பொருட்களுக்கு நிறுவனத்தில் போதிய இருப்பு இல்லை.',
  },

  // Customer Orders (Flow 2)
  ORDER_ESTIMATE_READY: {
    en: 'Order price estimate calculated.',
    ta: 'ஆர்டர் மதிப்பீட்டுத் தொகை கணக்கிடப்பட்டது.',
  },
  ORDER_PLACED: {
    en: 'Order placed successfully.',
    ta: 'ஆர்டர் வெற்றிகரமாக பதிவு செய்யப்பட்டது.',
  },
  ORDER_ACCEPTED: {
    en: 'Order accepted and inventory reserved.',
    ta: 'ஆர்டர் ஏற்கப்பட்டது, சரக்கு ஒதுக்கப்பட்டது.',
  },
  ORDER_REJECTED: {
    en: 'Order rejected by the company.',
    ta: 'நிறுவனத்தால் ஆர்டர் நிராகரிக்கப்பட்டது.',
  },
  ORDER_STATUS_UPDATED: {
    en: 'Order status updated successfully.',
    ta: 'ஆர்டர் நிலை வெற்றிகரமாக புதுப்பிக்கப்பட்டது.',
  },
  INVALID_ORDER_TRANSITION: {
    en: 'Invalid order status transition.',
    ta: 'தவறான ஆர்டர் நிலை மாற்றம்.',
  },

  // ERP Modules
  CLUSTER_REQUIRED: {
    en: 'Cluster ID is required for this ERP operation.',
    ta: 'இந்த ERP செயல்பாட்டிற்கு கிளஸ்டர் ஐடி தேவை.',
  },
  INVALID_CLUSTER_CATEGORY: {
    en: 'Invalid stock category for this cluster.',
    ta: 'இந்த கிளஸ்டருக்கு தவறான சரக்கு வகை.',
  },
  STOCK_ITEM_SAVED: {
    en: 'Cluster stock resource saved successfully.',
    ta: 'கிளஸ்டர் சரக்கு வளம் வெற்றிகரமாக சேமிக்கப்பட்டது.',
  },
  EMPLOYEE_SAVED: {
    en: 'Employee saved successfully.',
    ta: 'பணியாளர் விவரம் வெற்றிகரமாக சேமிக்கப்பட்டது.',
  },
  ATTENDANCE_SAVED_AND_LOCKED: {
    en: 'Attendance saved and day locked successfully.',
    ta: 'வருகைப்பதிவு சேமிக்கப்பட்டு நாள் பூட்டப்பட்டது.',
  },
  ATTENDANCE_DAY_LOCKED: {
    en: 'Attendance for this date is already locked and cannot be modified.',
    ta: 'இந்த நாளுக்கான வருகைப்பதிவு ஏற்கனவே பூட்டப்பட்டுள்ளது; மாற்ற முடியாது.',
  },
  PRODUCTION_SAVED: {
    en: 'Production entry recorded successfully.',
    ta: 'உற்பத்தி பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது.',
  },
  WAGE_PAID: {
    en: 'Artisan wage payment recorded successfully.',
    ta: 'கைவினைஞர் கூலி வழங்கல் வெற்றிகரமாக பதிவு செய்யப்பட்டது.',
  },
  INCOME_RECORDED: {
    en: 'Income entry recorded successfully.',
    ta: 'வருமானப் பதிவு வெற்றிகரமாக சேமிக்கப்பட்டது.',
  },
  QUALITY_CHECK_SAVED: {
    en: 'Quality check recorded successfully.',
    ta: 'தரப் பரிசோதனை வெற்றிகரமாக பதிவு செய்யப்பட்டது.',
  },
  WORKFLOW_SAVED: {
    en: 'Workflow assignment saved successfully.',
    ta: 'பணிப்பாய்வு ஒதுக்கீடு வெற்றிகரமாக சேமிக்கப்பட்டது.',
  },
  AI_ANALYSIS_SUCCESS: {
    en: 'AI decision analysis generated successfully.',
    ta: 'AI முடிவு பகுப்பாய்வு வெற்றிகரமாக உருவாக்கப்பட்டது.',
  },
  AI_SERVICE_UNAVAILABLE: {
    en: 'AI decision service is currently unavailable.',
    ta: 'AI சேவை தற்போது கிடைக்கவில்லை.',
  },
  NOTIFICATIONS_FETCHED: {
    en: 'Notifications fetched successfully.',
    ta: 'அறிவிப்புகள் வெற்றிகரமாக பெறப்பட்டன.',
  },
  NOTIFICATION_MARKED_READ: {
    en: 'Notification marked as read.',
    ta: 'அறிவிப்பு படித்ததாக குறிக்கப்பட்டது.',
  },
};

function resolveLanguage(req) {
  const headerLang = (req?.headers?.['accept-language'] || '').toLowerCase();
  if (headerLang.startsWith('ta') || headerLang.includes('ta')) {
    return 'ta';
  }
  if (headerLang.startsWith('en')) {
    return 'en';
  }
  if (req?.user?.preferredLanguage === 'ta' || req?.user?.preferredLanguage === 'en') {
    return req.user.preferredLanguage;
  }
  return 'en';
}

function getBilingualMessage(messageCode, fallbackEn = '', fallbackTa = '') {
  const entry = MESSAGES[messageCode];
  if (entry) {
    return { en: entry.en, ta: entry.ta };
  }
  return {
    en: fallbackEn || messageCode,
    ta: fallbackTa || fallbackEn || messageCode,
  };
}

function sendSuccess(res, req, { statusCode = 200, messageCode, data = null, meta = null, extraMessages = null }) {
  const lang = req.lang || resolveLanguage(req);
  const messages = extraMessages || getBilingualMessage(messageCode);
  const payload = {
    success: true,
    language: lang,
    messageCode,
    message: messages[lang] || messages.en,
    messages,
  };
  if (data !== null) payload.data = data;
  if (meta !== null) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

function sendError(res, req, { statusCode = 400, messageCode = 'INTERNAL_ERROR', details = null, fallbackEn = '', fallbackTa = '' }) {
  const lang = req.lang || resolveLanguage(req);
  const messages = getBilingualMessage(messageCode, fallbackEn, fallbackTa);
  const payload = {
    success: false,
    language: lang,
    messageCode,
    message: messages[lang] || messages.en,
    messages,
  };
  if (details !== null) payload.details = details;
  return res.status(statusCode).json(payload);
}

module.exports = {
  MESSAGES,
  resolveLanguage,
  getBilingualMessage,
  sendSuccess,
  sendError,
};
