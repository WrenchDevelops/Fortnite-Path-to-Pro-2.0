import type { Metadata } from 'next';
import { LegalPolicyDocument } from '../../components/legal/LegalPolicyDocument';
import { privacyPolicy } from '../../content/legal/policies';
export const metadata: Metadata = { title: 'Privacy Policy' };
export default function PrivacyPage(){return <LegalPolicyDocument title="Privacy Policy" markdown={privacyPolicy}/>;}
