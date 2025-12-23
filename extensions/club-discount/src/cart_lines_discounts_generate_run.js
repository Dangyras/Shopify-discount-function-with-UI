import {
  DiscountClass,
  ProductDiscountSelectionStrategy,
} from '../generated/api';

/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

/**
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (!input.cart.lines.length) {
    return { operations: [] };
  }

  const hasProductDiscountClass = input.discount.discountClasses.includes(
    DiscountClass.Product
  );

  if (!hasProductDiscountClass) {
    return { operations: [] };
  }

  // Parse metafield config
  let config = {
    cartLinePercentage: 0,
    onlyLoggedIn: false,
  };

  try {
    if (input.discount.metafield?.value) {
      config = JSON.parse(input.discount.metafield.value);
    }
  } catch {
    return { operations: [] };
  }

  // 🚫 Block guests if login-only is enabled
  if (config.onlyLoggedIn && !input.cart.buyerIdentity?.customer) {
    return { operations: [] };
  }

  // ⛔ Skip if percentage is zero or negative
  if (config.cartLinePercentage <= 0) {
    return { operations: [] };
  }

  const message = (config.discountMessage || "[discount] OFF").replace("[discount]", `${config.cartLinePercentage}%`);

  console.log("config.discountMessage", config.discountMessage);

  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates: [
            {
              message,
              targets: input.cart.lines.map((line) => ({
                cartLine: {
                  id: line.id,
                },
              })),
              value: {
                percentage: {
                  value: config.cartLinePercentage,
                },
              },
            },
          ],
          selectionStrategy: ProductDiscountSelectionStrategy.First,
        },
      },
    ],
  };
}
