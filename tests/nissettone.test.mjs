import assert from "node:assert/strict";
import {access,readFile} from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source=path=>readFile(new URL(path,import.meta.url),"utf8");
const rulesSource=await source("../lib/nissettone/rules.ts");
const rulesCompiled=ts.transpileModule(rulesSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const rules=await import(`data:text/javascript;base64,${Buffer.from(rulesCompiled).toString("base64")}`);
const validationSource=(await source("../lib/nissettone/validation.ts")).replace(/^import .*;\r?\n/gm,"");
const nameSource=await source("../lib/ticketing/name-format.ts");
const validationCompiled=ts.transpileModule(`${nameSource}\nconst NISSETTONE_MAX_QUANTITY=250;\nconst isDeclaredRomeMunicipality=value=>value.trim().toLocaleLowerCase("it-IT")==="roma";\nconst deliveryAvailableForQuantity=quantity=>Number.isInteger(quantity)&&quantity>=5;\nconst addressVerificationFor=method=>method==="PICKUP"?"NOT_REQUIRED":"PENDING";\n${validationSource}`,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const validationRules=await import(`data:text/javascript;base64,${Buffer.from(validationCompiled).toString("base64")}`);
const manualValidationSource=(await source("../lib/nissettone/manual-validation.ts")).replace(/^import .*;\r?\n/gm,"");
const manualValidationCompiled=ts.transpileModule(`${nameSource}\n${manualValidationSource}`,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const manualValidationRules=await import(`data:text/javascript;base64,${Buffer.from(manualValidationCompiled).toString("base64")}`);
const baseOrder={requestId:"11111111-1111-4111-8111-111111111111",quantity:1,firstName:"mARIA",lastName:"dE lUCA",email:"cliente@example.com",phone:"3331234567",deliveryMethod:"PICKUP",privacyAccepted:true,termsAccepted:true};

test("NISSETTONE has one 52 EUR server-side price for every payment method",()=>{
  assert.equal(rules.NISSETTONE_UNIT_PRICE_CENTS,5200);
  assert.equal(rules.nissettoneTotalCents(1),5200);
  assert.equal(rules.nissettoneTotalCents(3),15600);
  assert.throws(()=>rules.nissettoneTotalCents(0));
});

test("availability notice follows midnight in Europe/Rome on 20 November 2026",()=>{
  assert.equal(rules.NISSETTONE_AVAILABLE_FROM,"2026-11-20T00:00:00+01:00");
  assert.equal(rules.showNissettoneAvailabilityNotice(new Date("2026-11-19T22:59:59.999Z")),true);
  assert.equal(rules.showNissettoneAvailabilityNotice(new Date("2026-11-19T23:00:00.000Z")),false);
});

test("quantity and availability are capped at the real 250 item inventory",()=>{
  assert.equal(rules.NISSETTONE_INITIAL_STOCK,250);
  assert.equal(rules.validNissettoneQuantity(250,250),true);
  assert.equal(rules.validNissettoneQuantity(251,250),false);
  assert.equal(rules.validNissettoneQuantity(5,4),false);
  assert.equal(rules.availableStock(250,120,30),100);
});

test("delivery requires five items in Roma and pickup uses the official Sabotino-Antonini address",()=>{
  assert.equal(rules.isDeclaredRomeMunicipality(" Roma "),true);
  assert.equal(rules.isDeclaredRomeMunicipality("Fiumicino"),false);
  assert.equal(rules.addressVerificationFor("DELIVERY"),"PENDING");
  assert.equal(rules.addressVerificationFor("PICKUP"),"NOT_REQUIRED");
  assert.equal(rules.NISSETTONE_DELIVERY_MIN_QUANTITY,5);
  assert.equal(rules.deliveryAvailableForQuantity(4),false);
  assert.equal(rules.deliveryAvailableForQuantity(5),true);
  assert.match(rules.NISSETTONE_PICKUP_ADDRESS,/Pasticceria Sabotino-Antonini/);
  assert.match(rules.NISSETTONE_PICKUP_ADDRESS,/Via Sabotino 19/);
});

test("commercial PayPal checkout is fail-closed until pricing and infrastructure are approved",()=>{
  const configured={NISSETTONE_PAYPAL_ENABLED:"true",NISSETTONE_PRICING_APPROVED:"true",PAYPAL_CLIENT_ID:"client",PAYPAL_CLIENT_SECRET:"secret",PAYPAL_ENV:"sandbox",NISSETTONE_PAYPAL_WEBHOOK_ID:"webhook",NISSETTONE_TERMS_URL:"/nissettone/condizioni-preordine",NISSETTONE_PRIVACY_URL:"/privacy-policy"};
  assert.equal(rules.checkoutConfigured(configured),true);
  assert.equal(rules.checkoutConfigured({...configured,NISSETTONE_PAYPAL_WEBHOOK_ID:""}),false);
  assert.equal(rules.checkoutConfigured({...configured,PAYPAL_ENV:"invalid"}),false);
  assert.equal(rules.checkoutConfigured({...configured,NISSETTONE_PAYPAL_ENABLED:"false"}),false);
  assert.equal(rules.checkoutConfigured({...configured,NISSETTONE_PRICING_APPROVED:"false"}),false);
  assert.equal(rules.checkoutConfigured({...configured,NISSETTONE_TERMS_URL:""}),false);
  assert.equal(rules.checkoutConfigured({...configured,NISSETTONE_PRIVACY_URL:"http://example.com/privacy"}),false);
});

test("checkout consent links only to configured approved legal documents",async()=>{
  const checkout=await source("../components/NissettoneCheckout.tsx");
  assert.match(checkout,/Ho letto e accetto le/);
  assert.match(checkout,/Condizioni di preordine/);
  assert.match(checkout,/Informativa sulla privacy/);
  assert.doesNotMatch(checkout,/da approvare amministrativamente/);
  assert.match(checkout,/termsUrl&&privacyUrl/);
});

test("published NISSETTONE legal pages use verified facts and remain required by checkout",async()=>{
  const [conditions,privacy,checkout,sitemap,environment]=await Promise.all([
    source("../app/nissettone/condizioni/page.tsx"),
    source("../app/privacy-policy/page.tsx"),
    source("../components/NissettoneCheckout.tsx"),
    source("../app/sitemap.ts"),
    source("../.env.example"),
  ]);
  assert.match(conditions,/52,00 €/);
  assert.match(conditions,/iniziativa solidale e di raccolta fondi/);
  assert.match(conditions,/non attribuisce automaticamente al pagamento una qualificazione fiscale/);
  assert.match(conditions,/dynamic="force-dynamic"/);
  assert.match(conditions,/revalidate=0/);
  assert.match(conditions,/senza supplementi legati allo strumento scelto/);
  assert.match(conditions,/20 novembre 2026/);
  assert.match(conditions,/Pasticceria Sabotino/);
  assert.match(conditions,/Informazioni alimentari e allergeni/);
  assert.match(conditions,/href="\/privacy-policy"/);
  assert.doesNotMatch(conditions,/\[DA COMPLETARE\]|TODO|placeholder/i);
  assert.match(privacy,/Ordini e preordini NISSETTONE 2026/);
  assert.match(privacy,/dynamic="force-dynamic"/);
  assert.match(privacy,/revalidate=0/);
  assert.match(privacy,/Microsoft Graph/);
  assert.match(privacy,/PayPal/);
  assert.match(checkout,/input type="checkbox" required/);
  assert.doesNotMatch(checkout,/Consegna inclusa/);
  assert.match(sitemap,/\/nissettone\/condizioni/);
  assert.match(environment,/NISSETTONE_TERMS_URL=\/nissettone\/condizioni/);
  assert.match(environment,/NISSETTONE_PRIVACY_URL=\/privacy-policy/);
});

test("NISSETTONE product structured data reflects only a real public offer",async()=>{
  const [page,structuredData]=await Promise.all([
    source("../app/nissettone/page.tsx"),
    source("../lib/nissettone/structured-data.ts"),
  ]);
  assert.match(page,/createNissettoneProductJsonLd\(product,commerceConfigured&&currentPriceConfigured\)/);
  assert.match(page,/schema&&<StructuredData data=\{schema\}/);
  assert.match(structuredData,/product\.status==="ACTIVE"\|\|product\.status==="SOLD_OUT"/);
  assert.match(structuredData,/if\(!hasPublicOffer\)return null/);
  assert.match(structuredData,/brand:\{"@type":"Brand",name:"NISSETTONE"\}/);
  assert.match(structuredData,/price:\(product\.unitPriceCents\/100\)\.toFixed\(2\)/);
  assert.match(structuredData,/priceCurrency:product\.currency/);
  assert.match(structuredData,/product\.available<=0/);
  assert.match(structuredData,/https:\/\/schema\.org\/SoldOut/);
  assert.match(structuredData,/https:\/\/schema\.org\/InStock/);
  assert.doesNotMatch(structuredData,/PreOrder|aggregateRating|review:|priceValidUntil|validThrough|shippingDetails|hasMerchantReturnPolicy/);
});

test("migrations are additive, preserve historical orders and hold the 52 EUR product in DRAFT",async()=>{
  const [base,fiscal,price]=await Promise.all([source("../migrations/028_nissettone_2026.sql"),source("../migrations/029_nissettone_buyer_fiscal_data.sql"),source("../migrations/030_nissettone_price_52_checkout_hold.sql")]);
  assert.match(base,/CREATE TABLE IF NOT EXISTS nissettone_products/);
  assert.match(base,/CREATE TABLE IF NOT EXISTS nissettone_orders/);
  assert.match(base,/stock_total INTEGER NOT NULL/);
  assert.match(base,/quantity BETWEEN 1 AND 250/);
  assert.match(base,/VALUES\('nissettone-2026','NISSETTONE 2026',5000,'EUR',250,'DRAFT'/);
  assert.match(fiscal,/ADD COLUMN IF NOT EXISTS buyer_type/);
  assert.match(fiscal,/ADD COLUMN IF NOT EXISTS document_status/);
  assert.match(fiscal,/SET unit_price_cents=5500/);
  assert.match(fiscal,/status='DRAFT'/);
  assert.match(fiscal,/NOT EXISTS \(\s*SELECT 1 FROM nissettone_orders/);
  assert.match(price,/SET unit_price_cents=5200/);
  assert.match(price,/unit_price_cents NOT IN \(4900,5200,5500\)/);
  assert.match(price,/status='DRAFT'/);
  assert.match(price,/FOR UPDATE/);
  assert.match(price,/product_record\.status <> 'DRAFT'/);
  assert.match(price,/product_record\.currency <> 'EUR'/);
  assert.match(price,/product_record\.stock_total <> 250/);
  assert.match(price,/product_record\.stock_committed > product_record\.stock_total/);
  assert.doesNotMatch(price,/UPDATE nissettone_orders|DELETE FROM|DROP\s|TRUNCATE\s/i);
  assert.doesNotMatch(`${base}\n${fiscal}\n${price}`,/DROP\s|TRUNCATE\s|ALTER TABLE ticketing_|UPDATE ticketing_|DELETE FROM ticketing_/i);
});

test("buyer and fiscal data are validated server-side without mixing delivery address",async()=>{
  const validation=await source("../lib/nissettone/validation.ts");
  assert.match(validation,/buyerType==="ORGANIZATION"/);
  assert.match(validation,/!legalName\|\|!fiscalCode/);
  assert.match(validation,/buyerType==="ORGANIZATION"\?vatNumber/);
  assert.match(validation,/buyerType==="PRIVATE"&&invoiceRequested/);
  assert.match(validation,/deliveryMethod/);
  assert.match(validation,/fiscalStreet/);
  assert.match(validation,/street,houseNumber,postcode,city/);
  assert.doesNotMatch(validation,/buyerType==="ORGANIZATION"&&[^\n]*!vatNumber/);
  const privateOrder=validationRules.parseNissettoneOrderInput({...baseOrder,buyerType:"PRIVATE"});
  assert.equal(privateOrder.firstName,"Maria");
  assert.equal(privateOrder.lastName,"De Luca");
  assert.equal(privateOrder.fiscalCode,null);
  const company=validationRules.parseNissettoneOrderInput({...baseOrder,buyerType:"ORGANIZATION",legalName:"Impresa Demo",fiscalCode:"ABC123",vatNumber:"IT01234567890",fiscalStreet:"Via Roma",fiscalHouseNumber:"1",fiscalPostcode:"00100",fiscalCity:"Roma",fiscalProvince:"RM",fiscalCountry:"Italia"});
  assert.equal(company.vatNumber,"IT01234567890");
  const association=validationRules.parseNissettoneOrderInput({...baseOrder,buyerType:"ORGANIZATION",legalName:"Associazione Demo",fiscalCode:"DEF456",fiscalStreet:"Via Lazio",fiscalHouseNumber:"2",fiscalPostcode:"00100",fiscalCity:"Roma",fiscalProvince:"RM",fiscalCountry:"Italia"});
  assert.equal(association.vatNumber,null);
  const invoicedDelivery=validationRules.parseNissettoneOrderInput({...baseOrder,buyerType:"PRIVATE",invoiceRequested:true,fiscalCode:"RSSMRA80A01H501Z",fiscalStreet:"Via Fiscale",fiscalHouseNumber:"3",fiscalPostcode:"00100",fiscalCity:"Roma",fiscalProvince:"RM",fiscalCountry:"Italia",deliveryMethod:"DELIVERY",street:"Via Consegna",houseNumber:"4",postcode:"00100",city:"Roma"});
  assert.equal(invoicedDelivery,null);
  const eligibleDelivery=validationRules.parseNissettoneOrderInput({...baseOrder,quantity:5,buyerType:"PRIVATE",invoiceRequested:true,fiscalCode:"RSSMRA80A01H501Z",fiscalStreet:"Via Fiscale",fiscalHouseNumber:"3",fiscalPostcode:"00100",fiscalCity:"Roma",fiscalProvince:"RM",fiscalCountry:"Italia",deliveryMethod:"DELIVERY",street:"Via Consegna",houseNumber:"4",postcode:"00100",city:"Roma"});
  assert.equal(eligibleDelivery.fiscalStreet,"Via Fiscale");
  assert.equal(eligibleDelivery.street,"Via Consegna");
});

test("dashboard and exports keep fiscal data behind SUPERADMIN routes",async()=>{
  const [page,route,exporter,exportRoute]=await Promise.all([source("../components/StaffNissettoneOrders.tsx"),source("../app/api/nissettone/staff/orders/route.ts"),source("../lib/nissettone/export.ts"),source("../app/api/nissettone/staff/exports/[format]/route.ts")]);
  assert.match(page,/Dati fiscali riservati/);
  assert.match(page,/documentStatus/);
  assert.match(route,/role!=="SUPERADMIN"/);
  assert.match(route,/administrativeNotes/);
  assert.match(exporter,/Tipologia acquirente/);
  assert.match(exporter,/Codice fiscale/);
  assert.match(exporter,/Stato documento/);
  assert.match(exportRoute,/role!=="SUPERADMIN"/);
});

test("NISSETTONE email uses its dedicated Graph sender and fails closed when unset",async()=>{
  const [email,provider,env]=await Promise.all([source("../lib/nissettone/email.ts"),source("../lib/email/provider.ts"),source("../.env.example")]);
  assert.match(email,/NISSETTONE_EMAIL_FROM/);
  assert.match(email,/status:"DISABLED"/);
  assert.match(email,/from:sender/);
  assert.match(email,/replyTo:sender/);
  assert.match(provider,/microsoftGraphSettings\(message\.from\)/);
  assert.match(env,/NISSETTONE_EMAIL_FROM=ordini@nazionaleitalianasanitari\.com/);
});

test("inventory reservations and payment finalization are transactional and idempotent",async()=>{
  const repository=await source("../lib/nissettone/repository.ts");
  assert.match(repository,/withTransaction\(async client/);
  assert.match(repository,/productRow\(client,true\)/);
  assert.match(repository,/WHERE request_id=\$1/);
  assert.match(repository,/payment_status='PENDING' AND o\.reservation_expires_at>NOW\(\)/);
  assert.match(repository,/reservation_expires_at<=NOW\(\)/);
  assert.match(repository,/product\.unit_price_cents!==NISSETTONE_UNIT_PRICE_CENTS/);
  assert.match(repository,/if\(order\.payment_status==="PAID"\)return mapOrder\(order\)/);
  assert.match(repository,/currency!==order\.currency/);
  assert.match(repository,/Number\(amount\)\.toFixed\(2\)/);
  assert.match(repository,/stock_committed\+order\.quantity>product\.stock_total/);
  assert.match(repository,/ON CONFLICT DO NOTHING/);
});

test("manual NISSETTONE orders use the shared stock ledger without PayPal",async()=>{
  const [repository,route,component,migration,validation]=await Promise.all([
    source("../lib/nissettone/repository.ts"),
    source("../app/api/nissettone/staff/orders/route.ts"),
    source("../components/StaffNissettoneOrders.tsx"),
    source("../migrations/031_nissettone_manual_orders.sql"),
    source("../lib/nissettone/manual-validation.ts"),
  ]);
  assert.match(route,/role!=="SUPERADMIN"/);
  assert.match(route,/createNissettoneManualOrder/);
  assert.match(repository,/pg_advisory_xact_lock/);
  assert.match(repository,/availableStock\(product\.stock_total,product\.stock_committed/);
  assert.match(repository,/stock_committed=stock_committed\+\$2/);
  assert.match(repository,/MANUAL_ORDER_CREATED/);
  assert.match(repository,/order_source!=="MANUAL"/);
  assert.doesNotMatch(repository.slice(repository.indexOf("createNissettoneManualOrder"),repository.indexOf("updateNissettoneManualPayment")),/createPayPalOrder|provider_order_id|provider_capture_id/);
  assert.match(migration,/order_source TEXT NOT NULL DEFAULT 'ONLINE'/);
  assert.match(migration,/manual_payment_method/);
  assert.match(migration,/stock_released_at/);
  assert.doesNotMatch(migration,/UPDATE nissettone_orders|DELETE FROM|DROP\s|TRUNCATE\s/i);
  assert.match(validation,/paymentStatus==="PAID"/);
  assert.match(component,/\+ NUOVO ORDINE/);
  assert.match(component,/Nessuna transazione PayPal sarà generata/);
});

test("manual order validation accepts paid bank transfers and rejects invalid stock requests",()=>{
  const valid=manualValidationRules.parseNissettoneManualOrderInput({requestId:"11111111-1111-4111-8111-111111111111",productId:"22222222-2222-4222-8222-222222222222",buyerType:"PRIVATE",firstName:"mARIA",lastName:"dE lUCA",email:"CLIENTE@EXAMPLE.COM",phone:"3331234567",quantity:2,unitPriceCents:5200,paymentMethod:"BANK_TRANSFER",paymentStatus:"PAID",paymentDate:"2026-11-26",paymentReference:"TRN-123",fulfillmentStatus:"TO_PREPARE",administrativeNotes:"Ordine ricevuto via email"});
  assert.equal(valid.firstName,"Maria");
  assert.equal(valid.lastName,"De Luca");
  assert.equal(valid.email,"cliente@example.com");
  assert.equal(valid.paymentMethod,"BANK_TRANSFER");
  assert.equal(manualValidationRules.parseNissettoneManualOrderInput({...valid,quantity:251}),null);
  assert.equal(manualValidationRules.parseNissettoneManualOrderInput({...valid,paymentStatus:"PAID",paymentDate:null}),null);
});

test("manual cancellation restores stock once and keeps an operator audit",async()=>{
  const repository=await source("../lib/nissettone/repository.ts");
  const update=repository.slice(repository.indexOf("export async function updateNissettoneOrder"),repository.indexOf("export async function updateNissettoneStock"));
  assert.match(update,/row\.order_source==="MANUAL"&&input\.fulfillmentStatus==="CANCELLED"/);
  assert.match(update,/!row\.stock_released_at/);
  assert.match(update,/stock_committed=GREATEST\(0,stock_committed-\$2\)/);
  assert.match(update,/stock_released_at=COALESCE\(stock_released_at,NOW\(\)\)/);
  assert.match(update,/nissettone_inventory_movements[\s\S]*'REFUND'/);
  assert.match(update,/nissettone_admin_audit/);
});

test("refunds restore inventory and duplicate webhooks cannot be processed twice",async()=>{
  const repository=await source("../lib/nissettone/repository.ts");
  assert.equal(rules.nissettonePaymentDispositionForEvent("PAYMENT.CAPTURE.REFUNDED"),"REFUNDED");
  assert.equal(rules.nissettonePaymentDispositionForEvent("PAYMENT.CAPTURE.REVERSED"),"REFUNDED");
  assert.equal(rules.nissettonePaymentDispositionForEvent("PAYMENT.CAPTURE.DENIED"),"FAILED");
  assert.match(repository,/status==="REFUNDED"&&order\.payment_status==="PAID"/);
  assert.match(repository,/stock_committed=GREATEST\(0,stock_committed-\$2\)/);
  assert.match(repository,/movement_type,quantity,reason\) VALUES\(\$1,\$2,'REFUND'/);
  assert.match(repository,/nissettone_paypal_events\(event_id,event_type,order_id\)/);
});

test("REFUNDED and REVERSED share one idempotent inventory release path",async()=>{
  const [webhook,repository]=await Promise.all([source("../app/api/nissettone/paypal/webhook/route.ts"),source("../lib/nissettone/repository.ts")]);
  assert.match(webhook,/nissettonePaymentDispositionForEvent\(type\)/);
  assert.match(webhook,/disposition==="REFUNDED"/);
  assert.match(repository,/if\(status==="REFUNDED"&&order\.payment_status==="PAID"\)/);
  assert.match(repository,/WHERE id=\$1 AND payment_status<>\$2/);
  assert.match(repository,/ON CONFLICT DO NOTHING/);
});

test("webhook is signed with a dedicated id and checkout never uses PayPal Charity",async()=>{
  const [webhook,createOrder,checkout]=await Promise.all([
    source("../app/api/nissettone/paypal/webhook/route.ts"),
    source("../app/api/nissettone/orders/route.ts"),
    source("../components/NissettoneCheckout.tsx"),
  ]);
  assert.match(webhook,/NISSETTONE_PAYPAL_WEBHOOK_ID/);
  assert.match(webhook,/verifyPayPalWebhook\(request\.headers,event,webhookId\)/);
  assert.match(createOrder,/nissettoneTotal|totalCents|createNissettoneReservation/);
  assert.doesNotMatch(`${webhook}\n${createOrder}\n${checkout}`,/fundraiser\/charity|6169624/);
});

test("admin APIs and page are SUPERADMIN-only and keep economic data private",async()=>{
  const [ordersRoute,inventoryRoute,page,publicPage]=await Promise.all([
    source("../app/api/nissettone/staff/orders/route.ts"),
    source("../app/api/nissettone/staff/inventory/route.ts"),
    source("../app/staff/nissettone/page.tsx"),
    source("../app/nissettone/page.tsx"),
  ]);
  for(const value of [ordersRoute,inventoryRoute])assert.match(value,/role!=="SUPERADMIN"/);
  assert.match(page,/requireSuperadmin/);
  assert.doesNotMatch(publicPage,/revenueCents|ricavi complessivi|incassi totali/i);
});

test("inventory activation sends STATUS and records the DRAFT to ACTIVE audit atomically",async()=>{
  const [route,repository,dashboard,migration]=await Promise.all([
    source("../app/api/nissettone/staff/inventory/route.ts"),
    source("../lib/nissettone/repository.ts"),
    source("../components/StaffNissettoneOrders.tsx"),
    source("../migrations/028_nissettone_2026.sql"),
  ]);
  assert.match(dashboard,/name="action" defaultValue="STATUS"/);
  assert.match(route,/body\.action==="STATUS"/);
  assert.match(route,/body\.status==="ACTIVE"/);
  assert.match(repository,/UPDATE nissettone_products SET status=\$2/);
  assert.match(repository,/PRODUCT_STATUS/);
  assert.match(repository,/STOCK_UNCHANGED/);
  assert.match(migration,/quantity INTEGER NOT NULL CHECK \(quantity <> 0\)/);
});

test("the official product images and public SEO route are wired",async()=>{
  for(const file of ["nissettone-01.jpeg","nissettone-2.jpeg","nissettone-3.jpeg"]){
    await access(new URL(`../public/images/nissettone/${file}`,import.meta.url));
  }
  const [page,checkout,sitemap,site,styles,content]=await Promise.all([source("../app/nissettone/page.tsx"),source("../components/NissettoneCheckout.tsx"),source("../app/sitemap.ts"),source("../data/site.ts"),source("../app/globals.css"),source("../data/nissettone.ts")]);
  assert.match(page,/Product/);
  assert.match(page,/NISSETTONE 2026/);
  assert.match(checkout,/nissettone-2\.jpeg/);
  assert.match(checkout,/nissettone-3\.jpeg/);
  assert.doesNotMatch(checkout,/nissettone-2026\.jpg/);
  assert.doesNotMatch(checkout,/nissettone-prodotto\.jpg/);
  assert.match(page,/nissettone-3\.jpeg/);
  assert.doesNotMatch(page,/nissettone-2026\.jpg/);
  for(const project of ["Scuola Viva","Il Giardino Funzionale","NIS Care","Spirito NIS"])assert.match(content,new RegExp(project));
  assert.match(page,/Dona il Nissettone… sennò ti aspetta il siringone!/);
  assert.match(styles,/\.nissettone-hero\{min-height:520px!important/);
  assert.match(styles,/\.nissettone-project-grid/);
  assert.match(sitemap,/\/nissettone/);
  assert.match(site,/NISSETTONE/);
});

test("the Christmas campaign is session-scoped and reuses the official product flow",async()=>{
  await access(new URL("../public/images/nissettone/video-spot.mp4",import.meta.url));
  const [campaign,home,header,configuration,content]=await Promise.all([
    source("../components/NissettoneCampaignHome.tsx"),
    source("../app/page.tsx"),
    source("../components/Header.tsx"),
    source("../lib/nissettone/campaign.ts"),
    source("../data/nissettone.ts"),
  ]);
  assert.match(campaign,/sessionStorage\.getItem\(SESSION_KEY\)/);
  assert.match(content,/\/images\/nissettone\/video-spot\.mp4/);
  assert.match(campaign,/muted=\{takeoverMuted\}/);
  assert.match(campaign,/playsInline loop preload="metadata"/);
  assert.match(campaign,/prefers-reduced-motion: reduce/);
  assert.match(campaign,/href="\/nissettone"/);
  assert.match(home,/getNissettoneProduct/);
  assert.match(home,/NISSETTONE_UNIT_PRICE_CENTS/);
  assert.match(header,/nav-nissettone/);
  assert.match(configuration,/NISSETTONE_CAMPAIGN_ENABLED/);
});
