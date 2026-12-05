import type { Metadata } from 'next';
import { LegalPolicyDocument } from '../../components/legal/LegalPolicyDocument';
import { termsOfService } from '../../content/legal/policies';
export const metadata: Metadata = { title: 'Terms of Service' };
export default function TermsPage(){return <LegalPolicyDocument title="Terms of Service" markdown={termsOfService}/>;}
