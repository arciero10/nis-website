import {formatPersonNamePart} from "@/lib/ticketing/name-format";
import type {NissettoneManualOrderInput} from "@/lib/nissettone/repository";
import type {NissettoneManualPaymentMethod} from "@/lib/nissettone/rules";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const date=/^\d{4}-\d{2}-\d{2}$/;
const text=(value:unknown,max:number)=>typeof value==="string"?value.normalize("NFC").trim().replace(/\s+/g," ").slice(0,max):"";

export function parseNissettoneManualOrderInput(value:unknown):NissettoneManualOrderInput|null{
  if(!value||typeof value!=="object")return null;
  const body=value as Record<string,unknown>;
  const requestId=text(body.requestId,36);const productId=text(body.productId,36);
  const buyerType=body.buyerType==="PRIVATE"||body.buyerType==="ORGANIZATION"?body.buyerType:null;
  const rawFirstName=text(body.firstName,80);const rawLastName=text(body.lastName,80);const legalName=text(body.legalName,160);
  const firstName=buyerType==="ORGANIZATION"?legalName:formatPersonNamePart(rawFirstName);
  const lastName=buyerType==="ORGANIZATION"?"":formatPersonNamePart(rawLastName);
  const orderEmail=text(body.email,254).toLocaleLowerCase("it-IT");const phone=text(body.phone,40);
  const quantity=Number(body.quantity);const unitPriceCents=Number(body.unitPriceCents);
  const paymentMethod=body.paymentMethod==="BANK_TRANSFER"||body.paymentMethod==="CASH"||body.paymentMethod==="OTHER"?body.paymentMethod:null;
  const paymentStatus=body.paymentStatus==="PENDING"||body.paymentStatus==="PAID"?body.paymentStatus:null;
  const paymentDate=text(body.paymentDate,10)||null;const paymentReference=text(body.paymentReference,120)||null;
  const fulfillmentStatus=body.fulfillmentStatus==="TO_PREPARE"||body.fulfillmentStatus==="COMPLETED"?body.fulfillmentStatus:null;
  const administrativeNotes=text(body.administrativeNotes,1000)||null;
  if(!uuid.test(requestId)||!uuid.test(productId)||!buyerType||!firstName||(buyerType==="PRIVATE"&&!lastName)||!email.test(orderEmail)||phone.length<6||!Number.isInteger(quantity)||quantity<1||quantity>250||!Number.isInteger(unitPriceCents)||unitPriceCents<1||unitPriceCents>1_000_000||!paymentMethod||!paymentStatus||!fulfillmentStatus)return null;
  if(paymentStatus==="PAID"&&(!paymentDate||!date.test(paymentDate)))return null;
  if(paymentDate&&!date.test(paymentDate))return null;
  return {requestId,productId,buyerType,firstName,lastName,legalName:buyerType==="ORGANIZATION"?legalName:null,email:orderEmail,phone,quantity,unitPriceCents,paymentMethod,paymentStatus,paymentDate,paymentReference,fulfillmentStatus,administrativeNotes};
}

export function parseNissettoneManualPaymentInput(value:unknown):{id:string;paymentMethod:NissettoneManualPaymentMethod;paymentStatus:"PENDING"|"PAID";paymentDate:string|null;paymentReference:string|null;reason:string}|null{
  if(!value||typeof value!=="object")return null;
  const body=value as Record<string,unknown>;const id=text(body.id,36);const reason=text(body.reason,500);
  const paymentMethod:NissettoneManualPaymentMethod|null=body.paymentMethod==="BANK_TRANSFER"||body.paymentMethod==="CASH"||body.paymentMethod==="OTHER"?body.paymentMethod:null;
  const paymentStatus:"PENDING"|"PAID"|null=body.paymentStatus==="PENDING"||body.paymentStatus==="PAID"?body.paymentStatus:null;
  const paymentDate=text(body.paymentDate,10)||null;const paymentReference=text(body.paymentReference,120)||null;
  if(!uuid.test(id)||!paymentMethod||!paymentStatus||reason.length<3||(paymentStatus==="PAID"&&(!paymentDate||!date.test(paymentDate)))||(paymentDate&&!date.test(paymentDate)))return null;
  return {id,paymentMethod,paymentStatus,paymentDate,paymentReference,reason};
}
