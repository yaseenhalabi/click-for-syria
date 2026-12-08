import type { Campaign } from './campaigns';

export function prepareEmail(campaign: Campaign, body: string, signature: string) {
  const recipient = campaign.recipient?.email ?? '';
  const subject = campaign.emailSubject ?? '';
  const signedBody = signature.trim() ? body + '\n\n' + signature.trim() : body;
  const params = new URLSearchParams({ view: 'cm', fs: '1', to: recipient, su: subject, body: signedBody });
  return {
    gmailUrl: 'https://mail.google.com/mail/?' + params.toString(),
    text: 'To: ' + recipient + '\nSubject: ' + subject + '\n\n' + signedBody,
  };
}
