export type RiskLevel = 'LOW' | 'HIGH';

export interface RiskAssessment {
  level: RiskLevel;
  reason?: string;
  actionSummary: string;
}

const SUBMIT_PATTERNS = [
  /\bsubmit\b/i,
  /\bsend\b/i,
  /\bapply\b/i,
  /\bregister\b/i,
  /\bsign\s*up\b/i,
  /\bconfirm\b/i,
];

const FINANCIAL_PATTERNS = [
  /\bbuy\b/i,
  /\bpurchase\b/i,
  /\bpay\b/i,
  /\bcheckout\b/i,
  /\border\b/i,
  /\bsubscribe\b/i,
  /\btransfer\b/i,
  /\bfunds\b/i,
];

const DESTRUCTIVE_PATTERNS = [
  /\bdelete\b/i,
  /\bremove\b/i,
  /\bcancel\b/i,
  /\bterminate\b/i,
  /\bdestroy\b/i,
  /\bclear\s*all\b/i,
];

export function assessActionRisk(
  toolName: string,
  args: Record<string, unknown>,
  targetElementText?: string
): RiskAssessment {
  const text = targetElementText ? targetElementText.toLowerCase() : '';

  if (toolName === 'page_click') {
    for (const pat of FINANCIAL_PATTERNS) {
      if (pat.test(text)) {
        return {
          level: 'HIGH',
          reason: `Financial or purchase action detected ("${targetElementText}")`,
          actionSummary: `Click "${targetElementText || 'button'}" to complete payment/order`,
        };
      }
    }

    for (const pat of DESTRUCTIVE_PATTERNS) {
      if (pat.test(text)) {
        return {
          level: 'HIGH',
          reason: `Destructive action detected ("${targetElementText}")`,
          actionSummary: `Click "${targetElementText || 'button'}" to delete or cancel data`,
        };
      }
    }

    for (const pat of SUBMIT_PATTERNS) {
      if (pat.test(text)) {
        return {
          level: 'HIGH',
          reason: `Form submission detected ("${targetElementText}")`,
          actionSummary: `Click "${targetElementText || 'button'}" to submit form`,
        };
      }
    }

    return {
      level: 'LOW',
      actionSummary: `Click ${targetElementText ? `"${targetElementText}"` : `element [${args.elementId}]`}`,
    };
  }

  if (toolName === 'page_navigate') {
    return {
      level: 'LOW',
      actionSummary: `Navigate to ${args.url}`,
    };
  }

  if (toolName === 'page_type') {
    return {
      level: 'LOW',
      actionSummary: `Type "${args.text}" into input [${args.elementId}]`,
    };
  }

  if (toolName === 'page_select') {
    return {
      level: 'LOW',
      actionSummary: `Select "${args.value}" in dropdown [${args.elementId}]`,
    };
  }

  if (toolName === 'page_scroll') {
    return {
      level: 'LOW',
      actionSummary: `Scroll ${args.direction}`,
    };
  }

  if (toolName === 'page_wait') {
    return {
      level: 'LOW',
      actionSummary: `Wait ${args.seconds}s`,
    };
  }

  return {
    level: 'LOW',
    actionSummary: `${toolName}`,
  };
}

