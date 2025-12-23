import {
  reactExtension,
  useApi,
  BlockStack,
  FunctionSettings,
  Section,
  Text,
  Form,
  NumberField,
  Box,
  Checkbox,
  Heading,
  TextField,
} from "@shopify/ui-extensions-react/admin";
import { useState, useMemo } from "react";

const TARGET = "admin.discount-details.function-settings.render";
const METAFIELD_NAMESPACE = "$app:example-discounts--ui-extension";
const METAFIELD_KEY = "function-configuration";

export default reactExtension(TARGET, async (api) => {
  const existingDefinition = await getMetafieldDefinition(api.query);
  if (!existingDefinition) {
    const metafieldDefinition = await createMetafieldDefinition(api.query);
    if (!metafieldDefinition) throw new Error("Failed to create metafield definition");
  }
  return <App />;
});

function PercentageField({ label, defaultValue, value, onChange, name }) {
  return (
    <Box>
      <BlockStack gap="base">
        <NumberField
          label={label}
          name={name}
          value={Number(value)}
          defaultValue={String(defaultValue)}
          onChange={(value) => onChange(String(value))}
          suffix="%"
        />
      </BlockStack>
    </Box>
  );
}

function App() {
  const { applyExtensionMetafieldChange, i18n, initialPercentages, onPercentageValueChange, percentages, resetForm,
    onlyLoggedIn,
    setOnlyLoggedIn,
  discountMessage,
  setDiscountMessage } = useExtensionData();

  return (
    <FunctionSettings onSave={applyExtensionMetafieldChange}>
      <Heading size={6}>{i18n.translate("title")}</Heading>
      <Form onReset={resetForm}>
        <Section>
          <BlockStack gap="base">
            <PercentageField
              value={String(percentages.product)}
              defaultValue={String(initialPercentages.product)}
              onChange={(value) => onPercentageValueChange("product", value)}
              label={i18n.translate("percentage.Product")}
              name="product"
            />

            <TextField
              label="Discount message"
              helpText='Use [discount] to insert the percentage (e.g. "[discount] OFF for members")'
              value={discountMessage}
              onChange={setDiscountMessage}
            />

            <Checkbox
              label="Only apply discount to logged-in customers"
              checked={onlyLoggedIn}
              onChange={setOnlyLoggedIn}
            />
          </BlockStack>
        </Section>
      </Form>
    </FunctionSettings>
  );
}

function useExtensionData() {
  const { applyMetafieldChange, i18n, data } = useApi(TARGET);

  const metafieldConfig = useMemo(() => parseMetafield(
    data?.metafields.find((m) => m.key === METAFIELD_KEY)?.value
  ), [data?.metafields]);
  
  const [onlyLoggedIn, setOnlyLoggedIn] = useState(
    metafieldConfig.onlyLoggedIn
  );

  const [discountMessage, setDiscountMessage] = useState(
    metafieldConfig.discountMessage
  );

  const [percentages, setPercentages] = useState({ product: metafieldConfig.percentages.product });

  const onPercentageValueChange = (type, value) => {
    setPercentages((prev) => ({ ...prev, [type]: Number(value) }));
  };

  async function applyExtensionMetafieldChange() {
    await applyMetafieldChange({
      type: "updateMetafield",
      namespace: METAFIELD_NAMESPACE,
      key: METAFIELD_KEY,
      value: JSON.stringify({
        cartLinePercentage: percentages.product,
        onlyLoggedIn,
        discountMessage
      }),
      valueType: "json",
    });
  }

  const resetForm = () => {
    setPercentages({ product: metafieldConfig.percentages.product });
    setOnlyLoggedIn(metafieldConfig.onlyLoggedIn);
    setDiscountMessage(metafieldConfig.discountMessage);
  };

  return {
    applyExtensionMetafieldChange,
    i18n,
    initialPercentages: { product: metafieldConfig.percentages.product },
    percentages,
    onPercentageValueChange,
    resetForm,
    onlyLoggedIn,
    setOnlyLoggedIn,
    discountMessage,
    setDiscountMessage,
  };
}

async function getMetafieldDefinition(adminApiQuery) {
  const query = `#graphql
    query GetMetafieldDefinition {
      metafieldDefinitions(first: 1, ownerType: DISCOUNT, namespace: "${METAFIELD_NAMESPACE}", key: "${METAFIELD_KEY}") {
        nodes { id }
      }
    }
  `;
  const result = await adminApiQuery(query);
  return result?.data?.metafieldDefinitions?.nodes[0];
}

async function createMetafieldDefinition(adminApiQuery) {
  const definition = {
    access: { admin: "MERCHANT_READ_WRITE" },
    key: METAFIELD_KEY,
    name: "Discount Configuration",
    namespace: METAFIELD_NAMESPACE,
    ownerType: "DISCOUNT",
    type: "json",
  };
  const query = `#graphql
    mutation CreateMetafieldDefinition($definition: MetafieldDefinitionInput!) {
      metafieldDefinitionCreate(definition: $definition) {
        createdDefinition { id }
      }
    }
  `;
  const variables = { definition };
  const result = await adminApiQuery(query, { variables });
  return result?.data?.metafieldDefinitionCreate?.createdDefinition;
}

function parseMetafield(value) {
  try {
    const parsed = JSON.parse(value || "{}");
    return {
      percentages: { product: Number(parsed.cartLinePercentage ?? 0) },
      onlyLoggedIn: Boolean(parsed.onlyLoggedIn),
      discountMessage: parsed.discountMessage ?? "[discount] OFF",
    };
  } catch {
    return { 
      percentages: { product: 0 },
      onlyLoggedIn: false,
      discountMessage: "[discount] OFF"
    };
  }
}
