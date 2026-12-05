import type { Metadata } from 'next';
import { LegalPolicyDocument } from '../../components/legal/LegalPolicyDocument';
import { refundPolicy } from '../../content/legal/policies';
export const metadata: Metadata = { title: 'Refund Policy' };
export default function RefundsPage(){return <LegalPolicyDocument title="Refund Policy" markdown={refundPolicy}/>;}
