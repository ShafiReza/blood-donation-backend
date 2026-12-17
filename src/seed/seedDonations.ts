import { DonationRequest } from '../models/DonationRequest.js';
import { User } from '../models/User.js';
import { BLOOD_GROUPS, type DonationStatus } from '../types/index.js';

const PLACES = [
  { district: 'Dhaka', upazila: 'Dhanmondi', hospital: 'Square Hospitals Ltd', address: '18/F, Bir Uttam Qazi Nuruzzaman Sarak, West Panthapath, Dhaka' },
  { district: 'Dhaka', upazila: 'Mohammadpur', hospital: 'Dhaka Medical College Hospital', address: 'Secretariat Road, Shahbagh, Dhaka' },
  { district: 'Dhaka', upazila: 'Gulshan', hospital: 'United Hospital Limited', address: 'Plot 15, Road 71, Gulshan 2, Dhaka' },
  { district: 'Chattogram', upazila: 'Panchlaish', hospital: 'Chattogram Medical College Hospital', address: 'K.B. Fazlul Kader Road, Panchlaish, Chattogram' },
  { district: 'Sylhet', upazila: 'Sylhet Sadar', hospital: 'Sylhet MAG Osmani Medical College Hospital', address: 'Medical Road, Sylhet' },
  { district: 'Rajshahi', upazila: 'Paba', hospital: 'Rajshahi Medical College Hospital', address: 'Laxmipur, Rajshahi' },
  { district: 'Khulna', upazila: 'Khulna', hospital: 'Khulna Medical College Hospital', address: 'Hospital Road, Khulna' },
  { district: 'Barishal', upazila: 'Barishal Sadar', hospital: 'Sher-e-Bangla Medical College Hospital', address: 'Band Road, Barishal' },
  { district: 'Rangpur', upazila: 'Rangpur Sadar', hospital: 'Rangpur Medical College Hospital', address: 'Cantonment Road, Rangpur' },
  { district: 'Mymensingh', upazila: 'Mymensingh Sadar', hospital: 'Mymensingh Medical College Hospital', address: 'Charpara, Mymensingh' },
  { district: 'Cumilla', upazila: 'Cumilla Adarsha Sadar', hospital: 'Cumilla Medical College Hospital', address: 'Kotbari, Cumilla' },
  { district: 'Gazipur', upazila: 'Gazipur Sadar', hospital: 'Shaheed Tajuddin Ahmad Medical College', address: 'Chandona Chowrasta, Gazipur' },
];

const RECIPIENTS = ['Abdul Karim', 'Rokeya Begum', 'Md. Salauddin', 'Shirin Akhter', 'Nazmul Haque', 'Jesmin Ara', 'Faruk Hossain', 'Mst. Rina Khatun', 'Habibur Rahman', 'Sultana Razia', 'Anwar Hossain', 'Lutfun Nahar'];

const MESSAGES = [
  'Urgently need blood for an emergency surgery tonight. Please contact the attendant as soon as you can.',
  'Patient is undergoing dialysis and needs a transfusion this week. Any eligible donor will save a life.',
  'Scheduled operation tomorrow morning; two bags of blood are required. Thank you for your kindness.',
  'Accident victim admitted to the ICU. Fresh blood is needed immediately, please help.',
  'Mother is having a planned C-section and the doctor advised arranging blood in advance.',
  'Child with thalassemia needs a regular transfusion. A donor every few weeks makes a big difference.',
  'Patient recovering from cancer treatment needs platelets and blood; please reach out if you can donate.',
  'Elderly patient with severe anemia requires one bag of blood before the procedure.',
];

const TIMES = ['08:30', '09:00', '10:30', '11:00', '12:15', '14:00', '15:30', '17:00', '18:45'];

const PLAN: DonationStatus[] = [
  ...Array(14).fill('pending'),
  ...Array(8).fill('inprogress'),
  ...Array(8).fill('done'),
  ...Array(6).fill('canceled'),
];

const day = 24 * 60 * 60 * 1000;

export async function seedDonations(): Promise<{ created: number; skipped: boolean }> {
  if (await DonationRequest.exists({ isDemo: true })) return { created: 0, skipped: true };

  const donors = await User.find({ role: 'donor', status: 'active' }).sort({ email: 1 }).lean();
  if (donors.length < 2) throw new Error('Seed users first: at least two active donors are required.');

  const now = Date.now();
  const docs = PLAN.map((status, i) => {
    const requester = donors[i % donors.length];
    const helper = donors[(i + 3) % donors.length];
    const place = PLACES[i % PLACES.length];
    const future = status === 'pending';
    const offsetDays = future ? 1 + (i % 12) : -(2 + ((i * 5) % 110));
    const createdAt = new Date(now - (6 + ((i * 4) % 140)) * day);
    const hasDonor = status === 'inprogress' || status === 'done';
    const donationDate = new Date(now + offsetDays * day);
    donationDate.setHours(0, 0, 0, 0);

    return {
      requester: requester._id,
      requesterName: requester.name,
      requesterEmail: requester.email,
      recipientName: RECIPIENTS[i % RECIPIENTS.length],
      recipientDistrict: place.district,
      recipientUpazila: place.upazila,
      hospitalName: place.hospital,
      fullAddress: place.address,
      bloodGroup: BLOOD_GROUPS[(i * 3) % BLOOD_GROUPS.length],
      donationDate,
      donationTime: TIMES[i % TIMES.length],
      requestMessage: MESSAGES[i % MESSAGES.length],
      donationStatus: status,
      donor: hasDonor ? helper._id : null,
      donorName: hasDonor ? helper.name : null,
      donorEmail: hasDonor ? helper.email : null,
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
    };
  });

  await DonationRequest.insertMany(docs);
  return { created: docs.length, skipped: false };
}
