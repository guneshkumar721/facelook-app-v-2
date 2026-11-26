import React, { useState } from 'react';
import { 
  ArrowLeft, 
  ShieldCheck, 
  AlertOctagon, 
  DollarSign, 
  HeartHandshake, 
  UserCheck, 
  Copyright, 
  Flame, 
  FileCheck2, 
  Search,
  ChevronRight,
  ExternalLink,
  Shield,
  HelpCircle
} from 'lucide-react';

interface CommunityStandardsViewProps {
  onBack: () => void;
  onOpenAccountStatus?: () => void;
}

const STANDARDS_SECTIONS = [
  {
    id: 'spam',
    icon: AlertOctagon,
    color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/40',
    title: '1. Spam & Fake Engagement',
    summary: 'Prohibits artificial engagement, automated posting, deceptive links, and hashtag manipulation.',
    details: [
      'Do not create accounts designed to artificially boost like counts, comments, or shares.',
      'Do not post repetitive commercial messages, clickbait redirects, or deceptive third-party download links.',
      'Do not operate automated bots that scrape member information or perform coordinated mass actions.',
      'Unsolicited commercial broadcasting through direct messages is strictly prohibited.'
    ]
  },
  {
    id: 'scams',
    icon: DollarSign,
    color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
    title: '2. Scams, Fraud & Financial Security',
    summary: 'Zero tolerance for fraudulent schemes, advance-fee scams, phishing, and deceptive investments.',
    details: [
      'Do not promote guaranteed investment returns, cryptocurrency doubling schemes, or pyramid structures.',
      'Do not solicit money or gift cards under false pretenses or fabricated emergencies.',
      'Do not share phishing websites that impersonate login portals or financial institutions.',
      'Selling counterfeit goods or misrepresenting Marketplace products is strictly forbidden.'
    ]
  },
  {
    id: 'harassment',
    icon: HeartHandshake,
    color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/40',
    title: '3. Harassment, Bullying & Hate Speech',
    summary: 'Protects members from targeted degradation, intimidation, threats, and discrimination.',
    details: [
      'Do not target individuals with repeated unwanted contact, insults, or humiliation.',
      'Do not attack people on the basis of race, ethnicity, nationality, religion, sexual orientation, disability, or gender.',
      'Do not share non-consensual private information (doxxing), private contact numbers, or home addresses.',
      'Threats of physical harm, stalking, or incitement to harassment are immediately actioned.'
    ]
  },
  {
    id: 'impersonation',
    icon: UserCheck,
    color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/40',
    title: '4. Impersonation & Identity Authenticity',
    summary: 'Requires genuine identity representation. Forbids copying accounts or deceiving others.',
    details: [
      'Do not create profiles pretending to be another person, celebrity, brand, or organization without authorization.',
      'Fan pages and parody profiles must clearly declare their unofficial parody nature in their bio and name.',
      'Do not use someone else’s photos, likeness, or private assets to mislead other users.',
      'Creating duplicate accounts to evade a previous block or suspension is a severe violation.'
    ]
  },
  {
    id: 'copyright',
    icon: Copyright,
    color: 'text-purple-500 bg-purple-50 dark:bg-purple-950/40',
    title: '5. Copyright & Intellectual Property',
    summary: 'Protects original creators against unauthorized media re-uploading and piracy.',
    details: [
      'Only upload photos, videos, and music that you created or have express permission/license to use.',
      'Do not broadcast pirated movies, television shows, sports streams, or premium software.',
      'Respect trademark rights; do not use protected logos to confuse members about official endorsement.',
      'Content owners may submit takedown requests, which are reviewed by our safety compliance team.'
    ]
  },
  {
    id: 'harmful',
    icon: Flame,
    color: 'text-red-500 bg-red-50 dark:bg-red-950/40',
    title: '6. Violence, Harm & Dangerous Content',
    summary: 'Prohibits content depicting or promoting violence, illegal acts, or physical danger.',
    details: [
      'Do not depict graphic gore, excessive violence, animal cruelty, or self-harm.',
      'Do not facilitate illegal transactions, illicit substances, or regulated weapons.',
      'Do not organize or glorify criminal syndicates, violent extremism, or dangerous organizations.',
      'Credible threats to public safety are reported directly to relevant legal authorities.'
    ]
  },
  {
    id: 'enforcement',
    icon: FileCheck2,
    color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40',
    title: '7. Review & Enforcement Process',
    summary: 'Transparent, graduated sanctions tailored to the severity of verified violations.',
    details: [
      '1. Content Removal: Violating posts or reels are removed immediately from feeds and discovery.',
      '2. Official Warning: Member receives a recorded notice explaining the specific guideline violated.',
      '3. Feature Restriction: Repeated infractions result in temporary limits on posting, commenting, or messaging.',
      '4. Account Review: Severe or repeat breaches trigger account suspension under professional review.',
      '5. Appeals: Eligible decisions can be contested with formal appeal reviews in your Account Status tab.'
    ]
  }
];

export const CommunityStandardsView: React.FC<CommunityStandardsViewProps> = ({
  onBack,
  onOpenAccountStatus
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSection, setExpandedSection] = useState<string | null>('spam');

  const filteredSections = STANDARDS_SECTIONS.filter(s => 
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.details.some(d => d.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4 pb-16 px-2 sm:px-0">
      {/* Top Banner Card */}
      <div className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] p-4 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-[#1877f2]" />
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                  Community Standards
                </h1>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Our principles and guidelines for keeping FACELOOK safe and authentic
              </p>
            </div>
          </div>

          {onOpenAccountStatus && (
            <button
              onClick={onOpenAccountStatus}
              className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-[#1877f2] dark:text-blue-300 rounded-xl text-xs font-bold transition-colors cursor-pointer border border-blue-200/60 dark:border-blue-900/60 flex items-center gap-1.5"
            >
              <Shield className="w-4 h-4" />
              <span>Check Account Status</span>
            </button>
          )}
        </div>

        {/* Commitment Statement */}
        <div className="p-4 bg-gradient-to-r from-blue-50/80 to-indigo-50/60 dark:from-blue-950/30 dark:to-indigo-950/20 rounded-xl border border-blue-100 dark:border-blue-900/40 text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
          FACELOOK is built for authentic community connection, creative expression, and real-time social sharing. 
          To protect our members and ensure fairness, everyone who uses FACELOOK agrees to adhere to these community rules. 
          All moderation decisions are grounded in real policy guidelines, with zero fabricated warnings.
        </div>

        {/* Search Bar */}
        <div className="mt-4 relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search policies (spam, scam, copyright, harassment)..."
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
          />
        </div>
      </div>

      {/* Rules Accordion Sections */}
      <div className="space-y-3">
        {filteredSections.map((sec) => {
          const Icon = sec.icon;
          const isExpanded = expandedSection === sec.id;

          return (
            <div 
              key={sec.id}
              className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs overflow-hidden transition-all"
            >
              <button
                type="button"
                onClick={() => setExpandedSection(isExpanded ? null : sec.id)}
                className="w-full p-4 sm:p-5 flex items-start sm:items-center justify-between text-left hover:bg-gray-50/60 dark:hover:bg-[#3a3b3c]/30 transition-colors cursor-pointer gap-3"
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className={`p-2.5 rounded-xl ${sec.color} shrink-0`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white">
                      {sec.title}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                      {sec.summary}
                    </p>
                  </div>
                </div>
                <div className={`transform transition-transform text-gray-400 shrink-0 ${isExpanded ? 'rotate-90' : ''}`}>
                  <ChevronRight className="w-5 h-5" />
                </div>
              </button>

              {isExpanded && (
                <div className="px-4 sm:px-6 pb-5 pt-1 border-t border-gray-100 dark:border-[#393a3b] bg-gray-50/40 dark:bg-[#18191a]/30">
                  <p className="text-xs text-gray-600 dark:text-gray-300 font-medium mb-3 pt-3">
                    {sec.summary}
                  </p>
                  <ul className="space-y-2">
                    {sec.details.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-gray-700 dark:text-gray-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1877f2] shrink-0 mt-1.5" />
                        <span className="leading-relaxed">{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}

        {filteredSections.length === 0 && (
          <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center text-gray-500">
            <HelpCircle className="w-8 h-8 mx-auto text-gray-400 mb-2" />
            <p className="font-semibold text-sm">No standards matching "{searchQuery}"</p>
            <p className="text-xs mt-1">Try searching for terms like "spam", "scam", "impersonation", or "copyright".</p>
          </div>
        )}
      </div>

      {/* Footer Navigation Bar */}
      <div className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] flex items-center justify-between text-xs text-gray-500">
        <span>Need further guidance or experiencing an issue?</span>
        <button
          onClick={onBack}
          className="text-[#1877f2] font-bold hover:underline cursor-pointer"
        >
          Return to Feed
        </button>
      </div>
    </div>
  );
};
