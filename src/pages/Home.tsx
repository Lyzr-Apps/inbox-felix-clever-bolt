import { useState, useEffect } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Inbox,
  Clock,
  Search,
  Settings,
  MessageSquare,
  Phone,
  Mail,
  PhoneCall,
  Plus,
  ChevronDown,
  ChevronUp,
  Send,
  Calendar,
  CheckCircle,
  AlertCircle,
  Loader2,
  X,
  Flame,
  User,
  ArrowLeft,
  Sparkles,
  ListChecks,
  Trash2,
  Archive,
  Bell,
  Mic
} from 'lucide-react'

// Agent IDs from workflow.json
const AGENT_IDS = {
  INBOX_ORCHESTRATOR: '697217aad6d0dcaec111b33a',
  LEAD_SCORER: '697217501d92f5e2dd22d96f',
  THREAD_SUMMARIZER: '697217691d92f5e2dd22d97e',
  SPAM_FILTER: '697217811d92f5e2dd22d985',
  FELIX_CALL: '697217cbd6d0dcaec111b373',
  FOLLOWUP_QUEUE: '697217e7d6d0dcaec111b37a',
  REPLY_ASSISTANT: '697218061d92f5e2dd22da08',
  TASK_EXTRACTOR: '69721824d6d0dcaec111b39a'
}

// TypeScript Interfaces from test responses
interface LeadScorerResult {
  intent_classification: 'HOT' | 'WARM' | 'COLD'
  urgency_score: number
  is_sla_critical: boolean
  detected_signals: string[]
  reasoning: string
  recommended_response_time: string
}

interface DealFacts {
  budget: string | null
  timeline: string | null
  property_address: string | null
  offer_amount: string | null
  bedrooms: string | null
  bathrooms: string | null
  financing_type: string | null
  additional_facts: string[]
}

interface EvidenceLink {
  fact: string
  message_id: string
  quote: string
}

interface ThreadSummarizerResult {
  summary: string
  deal_facts: DealFacts
  conversation_stage: string
  stakeholders: string[]
  evidence_links: EvidenceLink[]
}

interface SpamFilterResult {
  is_spam: boolean
  is_scam: boolean
  is_low_quality: boolean
  confidence_score: number
  detected_patterns: string[]
  severity: string
  reasoning: string
  recommended_action: string
}

interface FelixCallResult {
  call_id: string
  caller_info: {
    name: string | null
    phone: string | null
    email: string | null
  }
  property_interest: {
    address: string
    listing_id: string | null
  }
  showing_request: {
    requested: boolean
    preferred_date: string | null
    preferred_time: string | null
    flexibility: string
  }
  lead_qualification: {
    is_pre_approved: boolean
    timeline: string | null
    urgency_level: string
  }
  call_summary: string
  transcript: string
  follow_up_action: string
}

interface DraftMessage {
  approach: string
  message: string
  tone: string
}

interface FollowUpResult {
  thread_id: string
  days_since_last_message: number
  requires_followup: boolean
  priority: string
  last_context: string
  follow_up_strategy: string
  draft_messages: DraftMessage[]
  recommended_send_time: string
  notification_sent_to_slack: boolean
}

interface SuggestedReply {
  style: string
  message: string
  rationale: string
}

interface ReplyAssistantResult {
  original_draft: string
  suggested_replies: SuggestedReply[]
  personalization_applied: {
    contact_name: string | null
    property_reference: string
    context_details: string[]
  }
  tone_analysis: string
  recommended_style: string
}

interface Task {
  task_id: string
  title: string
  description: string
  category: string
  priority: string
  due_date: string
  due_time: string | null
  assigned_to: string
  context: string
}

interface TaskExtractorResult {
  detected_tasks: Task[]
  total_tasks_extracted: number
  tasks_created_in_google: number
  urgent_tasks_count: number
  reminder_notes: string[]
}

// Mock Data
interface Message {
  id: string
  sender: string
  content: string
  timestamp: Date
  isAgent: boolean
}

interface Thread {
  id: string
  contactName: string
  contactPhone: string
  channel: 'SMS' | 'Email' | 'Social' | 'Call'
  messages: Message[]
  unreadCount: number
  priority: 'hot' | 'warm' | 'cold'
  lastMessageTime: Date
  snippet: string
  isSpam?: boolean
  isMissedCall?: boolean
  felixAnswered?: boolean
  leadScore?: number
  summary?: ThreadSummarizerResult
  urgency?: number
}

const mockThreads: Thread[] = [
  {
    id: '1',
    contactName: 'Sarah Martinez',
    contactPhone: '555-0101',
    channel: 'SMS',
    priority: 'hot',
    unreadCount: 2,
    leadScore: 98,
    urgency: 98,
    lastMessageTime: new Date(Date.now() - 1000 * 60 * 5), // 5 min ago
    snippet: 'Need to see the downtown condo TODAY at 3pm. Budget is $500k...',
    messages: [
      {
        id: 'm1',
        sender: 'Sarah Martinez',
        content: 'Hi! I need to see the downtown condo TODAY. Can we schedule a tour at 3pm? My budget is $500k and I\'m ready to make an offer if it meets my needs.',
        timestamp: new Date(Date.now() - 1000 * 60 * 5),
        isAgent: false
      }
    ]
  },
  {
    id: '2',
    contactName: 'John Peterson',
    contactPhone: '555-0102',
    channel: 'Email',
    priority: 'warm',
    unreadCount: 1,
    leadScore: 75,
    lastMessageTime: new Date(Date.now() - 1000 * 60 * 30), // 30 min ago
    snippet: 'What are the property taxes on 456 Maple Drive?',
    messages: [
      {
        id: 'm2',
        sender: 'John Peterson',
        content: 'I\'m interested in 456 Maple Drive. Can you tell me more about the property taxes and HOA fees?',
        timestamp: new Date(Date.now() - 1000 * 60 * 30),
        isAgent: false
      }
    ]
  },
  {
    id: '3',
    contactName: 'Unknown Sender',
    contactPhone: '555-SPAM',
    channel: 'Social',
    priority: 'cold',
    unreadCount: 0,
    isSpam: true,
    lastMessageTime: new Date(Date.now() - 1000 * 60 * 60), // 1 hr ago
    snippet: 'CONGRATULATIONS! You\'ve won a FREE vacation! Click here...',
    messages: [
      {
        id: 'm3',
        sender: 'Unknown Sender',
        content: 'CONGRATULATIONS! You\'ve won a FREE vacation! Click here now to claim your prize before it expires! Limited time offer!!!',
        timestamp: new Date(Date.now() - 1000 * 60 * 60),
        isAgent: false
      }
    ]
  },
  {
    id: '4',
    contactName: 'Mike Johnson',
    contactPhone: '555-0123',
    channel: 'Call',
    priority: 'hot',
    unreadCount: 1,
    isMissedCall: true,
    felixAnswered: true,
    leadScore: 85,
    lastMessageTime: new Date(Date.now() - 1000 * 60 * 15), // 15 min ago
    snippet: 'Interested in 3-bedroom house on Oak Avenue, pre-approved for $600k',
    messages: [
      {
        id: 'm4',
        sender: 'FELIX',
        content: 'Call Summary: Caller is interested in scheduling a showing for the 3-bedroom house on Oak Avenue this weekend. They are pre-approved for up to $600k and requested a call back.',
        timestamp: new Date(Date.now() - 1000 * 60 * 15),
        isAgent: true
      }
    ]
  },
  {
    id: '5',
    contactName: 'Emily Chen',
    contactPhone: '555-0104',
    channel: 'Email',
    priority: 'warm',
    unreadCount: 0,
    lastMessageTime: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5), // 5 days ago
    snippet: 'Thanks for the info on 789 Oak Street. Let me discuss with my spouse.',
    messages: [
      {
        id: 'm5',
        sender: 'Agent',
        content: 'Here are the details for 789 Oak Street. 3 bed, 2 bath, $425k. Great neighborhood with excellent schools.',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6),
        isAgent: true
      },
      {
        id: 'm6',
        sender: 'Emily Chen',
        content: 'Thanks for the info. Let me discuss with my spouse and get back to you.',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
        isAgent: false
      }
    ]
  }
]

// Helper functions
function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString()
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
}

// Sub-components
function ChannelBadge({ channel }: { channel: Thread['channel'] }) {
  const configs = {
    SMS: { icon: MessageSquare, label: 'SMS', color: 'bg-blue-500' },
    Email: { icon: Mail, label: 'Email', color: 'bg-purple-500' },
    Social: { icon: MessageSquare, label: 'Social', color: 'bg-pink-500' },
    Call: { icon: Phone, label: 'Call', color: 'bg-green-500' }
  }
  const config = configs[channel]
  const Icon = config.icon

  return (
    <div className={cn('flex items-center gap-1 px-2 py-1 rounded-full text-white text-xs', config.color)}>
      <Icon size={12} />
      <span>{config.label}</span>
    </div>
  )
}

function PriorityPill({ priority, urgency }: { priority: Thread['priority'], urgency?: number }) {
  const configs = {
    hot: { label: 'Hot Lead', color: 'bg-orange-500', icon: Flame },
    warm: { label: 'Warm', color: 'bg-yellow-500', icon: null },
    cold: { label: 'Cold', color: 'bg-gray-400', icon: null }
  }
  const config = configs[priority]
  const Icon = config.icon

  return (
    <div className={cn('flex items-center gap-1 px-2 py-1 rounded-full text-white text-xs font-medium', config.color)}>
      {Icon && <Icon size={12} />}
      <span>{config.label}</span>
      {urgency && <span className="ml-1">({urgency})</span>}
    </div>
  )
}

function ThreadCard({ thread, onClick }: { thread: Thread, onClick: () => void }) {
  return (
    <Card
      className={cn(
        'cursor-pointer transition-all hover:shadow-md border-l-4',
        thread.priority === 'hot' ? 'border-l-orange-500 bg-orange-50' :
        thread.priority === 'warm' ? 'border-l-yellow-500' : 'border-l-gray-300',
        thread.unreadCount > 0 && 'bg-blue-50'
      )}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <Avatar className="h-10 w-10">
            <AvatarFallback className={cn(
              thread.priority === 'hot' ? 'bg-orange-500 text-white' : 'bg-gray-300'
            )}>
              {getInitials(thread.contactName)}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="font-semibold text-gray-900 truncate">{thread.contactName}</h3>
              <span className="text-xs text-gray-500 whitespace-nowrap">{formatTimeAgo(thread.lastMessageTime)}</span>
            </div>

            <p className="text-sm text-gray-600 line-clamp-2 mb-2">{thread.snippet}</p>

            <div className="flex items-center gap-2 flex-wrap">
              <ChannelBadge channel={thread.channel} />
              <PriorityPill priority={thread.priority} urgency={thread.urgency} />

              {thread.isMissedCall && (
                <Badge variant="destructive" className="text-xs">
                  <PhoneCall size={10} className="mr-1" />
                  {thread.felixAnswered ? 'FELIX Answered' : 'Call Back'}
                </Badge>
              )}

              {thread.isSpam && (
                <Badge variant="secondary" className="text-xs bg-red-100 text-red-700">
                  Spam
                </Badge>
              )}

              {thread.unreadCount > 0 && (
                <div className="ml-auto">
                  <div className="bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {thread.unreadCount}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function DealFactsCard({ facts }: { facts: DealFacts }) {
  const factsList = [
    { label: 'Budget', value: facts.budget },
    { label: 'Timeline', value: facts.timeline },
    { label: 'Property', value: facts.property_address },
    { label: 'Offer', value: facts.offer_amount },
    { label: 'Bedrooms', value: facts.bedrooms },
    { label: 'Bathrooms', value: facts.bathrooms },
    { label: 'Financing', value: facts.financing_type }
  ]

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <ListChecks size={16} />
          Deal Facts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {factsList.map(fact => fact.value && (
          <div key={fact.label} className="flex justify-between text-sm">
            <span className="text-gray-600">{fact.label}:</span>
            <span className="font-medium text-gray-900">{fact.value}</span>
          </div>
        ))}
        {facts.additional_facts.length > 0 && (
          <div className="pt-2 border-t">
            <p className="text-xs text-gray-600 mb-1">Additional:</p>
            {facts.additional_facts.map((fact, i) => (
              <p key={i} className="text-sm">{fact}</p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// Main Component
export default function Home() {
  const [activeScreen, setActiveScreen] = useState<'inbox' | 'followups' | 'search' | 'settings'>('inbox')
  const [activeTab, setActiveTab] = useState<'all' | 'unreads' | 'missed' | 'hot'>('unreads')
  const [threads] = useState<Thread[]>(mockThreads)
  const [selectedThread, setSelectedThread] = useState<Thread | null>(null)
  const [felixEnabled, setFelixEnabled] = useState(true)
  const [composeMessage, setComposeMessage] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // Agent response states
  const [summaryExpanded, setSummaryExpanded] = useState(false)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [threadSummary, setThreadSummary] = useState<ThreadSummarizerResult | null>(null)
  const [replyAssistVisible, setReplyAssistVisible] = useState(false)
  const [loadingReply, setLoadingReply] = useState(false)
  const [suggestedReplies, setSuggestedReplies] = useState<SuggestedReply[]>([])
  const [loadingFollowups, setLoadingFollowups] = useState(false)
  const [followups, setFollowups] = useState<FollowUpResult[]>([])
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [extractedTasks, setExtractedTasks] = useState<Task[]>([])

  // Filter threads based on active tab
  const filteredThreads = threads.filter(thread => {
    if (activeTab === 'unreads') return thread.unreadCount > 0
    if (activeTab === 'missed') return thread.isMissedCall
    if (activeTab === 'hot') return thread.priority === 'hot'
    return true
  }).filter(thread => !thread.isSpam) // Always filter out spam

  // Load thread summary when thread is selected
  useEffect(() => {
    if (selectedThread && !threadSummary) {
      loadThreadSummary()
    }
  }, [selectedThread])

  // Load followups on screen change
  useEffect(() => {
    if (activeScreen === 'followups' && followups.length === 0) {
      loadFollowups()
    }
  }, [activeScreen])

  async function loadThreadSummary() {
    if (!selectedThread) return

    setLoadingSummary(true)
    try {
      const conversationText = selectedThread.messages
        .map(m => `[${m.isAgent ? 'Agent' : m.sender}] ${m.content}`)
        .join(', ')

      const result = await callAIAgent(
        `Conversation thread: ${conversationText}`,
        AGENT_IDS.THREAD_SUMMARIZER
      )

      if (result.success && result.response.status === 'success') {
        setThreadSummary(result.response.result as ThreadSummarizerResult)
      }
    } catch (error) {
      console.error('Failed to load summary:', error)
    } finally {
      setLoadingSummary(false)
    }
  }

  async function handleAIAssist() {
    if (!selectedThread || !composeMessage) return

    setLoadingReply(true)
    setReplyAssistVisible(true)

    try {
      const context = threadSummary
        ? `Customer: ${selectedThread.contactName}, Budget: ${threadSummary.deal_facts.budget}, Property: ${threadSummary.deal_facts.property_address}`
        : `Customer: ${selectedThread.contactName}`

      const result = await callAIAgent(
        `Rewrite this message to be friendlier: "${composeMessage}". Context: ${context}`,
        AGENT_IDS.REPLY_ASSISTANT
      )

      if (result.success && result.response.status === 'success') {
        const replyData = result.response.result as ReplyAssistantResult
        setSuggestedReplies(replyData.suggested_replies)
      }
    } catch (error) {
      console.error('Failed to get AI suggestions:', error)
    } finally {
      setLoadingReply(false)
    }
  }

  async function loadFollowups() {
    setLoadingFollowups(true)
    try {
      // Find stalled threads (no activity in 5+ days)
      const stalledThreads = threads.filter(t => {
        const daysSince = Math.floor((Date.now() - t.lastMessageTime.getTime()) / (1000 * 60 * 60 * 24))
        return daysSince >= 5 && !t.isSpam
      })

      const followupResults: FollowUpResult[] = []

      for (const thread of stalledThreads.slice(0, 3)) {
        const daysSince = Math.floor((Date.now() - thread.lastMessageTime.getTime()) / (1000 * 60 * 60 * 24))

        const result = await callAIAgent(
          `Stalled conversation: Last contact ${daysSince} days ago. Customer: ${thread.contactName}. Last message: ${thread.snippet}`,
          AGENT_IDS.FOLLOWUP_QUEUE
        )

        if (result.success && result.response.status === 'success') {
          followupResults.push(result.response.result as FollowUpResult)
        }
      }

      setFollowups(followupResults)
    } catch (error) {
      console.error('Failed to load followups:', error)
    } finally {
      setLoadingFollowups(false)
    }
  }

  async function handleCreateTask() {
    if (!selectedThread) return

    setLoadingTasks(true)
    try {
      const messagesText = selectedThread.messages
        .map(m => m.content)
        .join(' ')

      const result = await callAIAgent(
        `Message thread: ${messagesText}`,
        AGENT_IDS.TASK_EXTRACTOR
      )

      if (result.success && result.response.status === 'success') {
        const taskData = result.response.result as TaskExtractorResult
        setExtractedTasks(taskData.detected_tasks)
      }
    } catch (error) {
      console.error('Failed to extract tasks:', error)
    } finally {
      setLoadingTasks(false)
    }
  }

  // Inbox Screen
  function InboxScreen() {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-900 to-blue-700 text-white p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Inbox size={24} />
              <div>
                <h1 className="text-xl font-bold">Inbox</h1>
                <p className="text-xs text-blue-200">
                  {filteredThreads.filter(t => t.unreadCount > 0).length} unread
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {felixEnabled && (
                <Badge className="bg-green-500 text-white">
                  <Phone size={10} className="mr-1" />
                  FELIX Active
                </Badge>
              )}
              <Bell size={20} />
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 overflow-x-auto">
            {[
              { id: 'all', label: 'All', count: threads.length },
              { id: 'unreads', label: 'Unreads', count: threads.filter(t => t.unreadCount > 0).length },
              { id: 'missed', label: 'Missed Calls', count: threads.filter(t => t.isMissedCall).length },
              { id: 'hot', label: 'Hot Leads', count: threads.filter(t => t.priority === 'hot').length }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                  activeTab === tab.id
                    ? 'bg-white text-blue-900'
                    : 'bg-blue-800 text-white hover:bg-blue-700'
                )}
              >
                {tab.label} {tab.count > 0 && `(${tab.count})`}
              </button>
            ))}
          </div>
        </div>

        {/* Thread List */}
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-3">
            {filteredThreads.length === 0 ? (
              <div className="text-center py-12">
                <CheckCircle size={48} className="mx-auto text-gray-400 mb-3" />
                <p className="text-gray-600 font-medium">All caught up!</p>
                <p className="text-sm text-gray-500">No messages in this category</p>
              </div>
            ) : (
              filteredThreads.map(thread => (
                <ThreadCard
                  key={thread.id}
                  thread={thread}
                  onClick={() => setSelectedThread(thread)}
                />
              ))
            )}
          </div>
        </ScrollArea>

        {/* Floating Action Button */}
        <button className="fixed bottom-20 right-6 bg-blue-600 text-white rounded-full p-4 shadow-lg hover:bg-blue-700 transition-colors">
          <Plus size={24} />
        </button>
      </div>
    )
  }

  // Thread Detail Screen
  function ThreadDetailScreen() {
    if (!selectedThread) return null

    return (
      <div className="flex flex-col h-full bg-white">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-900 to-blue-700 text-white p-4">
          <div className="flex items-center gap-3 mb-3">
            <button onClick={() => setSelectedThread(null)} className="hover:bg-blue-800 rounded p-1">
              <ArrowLeft size={20} />
            </button>
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-white text-blue-900">
                {getInitials(selectedThread.contactName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h2 className="font-semibold">{selectedThread.contactName}</h2>
              <p className="text-xs text-blue-200">{selectedThread.contactPhone}</p>
            </div>
            <ChannelBadge channel={selectedThread.channel} />
          </div>

          {/* Summary Toggle */}
          <button
            onClick={() => setSummaryExpanded(!summaryExpanded)}
            className="w-full bg-blue-800 hover:bg-blue-700 rounded-lg p-3 flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-2">
              <Sparkles size={16} />
              <span className="text-sm font-medium">AI Summary</span>
            </div>
            {summaryExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>

        {/* Collapsible Summary */}
        {summaryExpanded && (
          <div className="border-b bg-blue-50 p-4">
            {loadingSummary ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="animate-spin mr-2" size={16} />
                <span className="text-sm text-gray-600">Generating summary...</span>
              </div>
            ) : threadSummary ? (
              <div className="space-y-3">
                <div className="bg-white rounded-lg p-3">
                  <p className="text-sm text-gray-700">{threadSummary.summary}</p>
                  <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                    <Badge variant="outline">{threadSummary.conversation_stage}</Badge>
                    <span>•</span>
                    <span>{threadSummary.stakeholders.join(', ')}</span>
                  </div>
                </div>

                <DealFactsCard facts={threadSummary.deal_facts} />
              </div>
            ) : (
              <p className="text-sm text-gray-600">Click to load summary</p>
            )}
          </div>
        )}

        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {selectedThread.messages.map(message => (
              <div
                key={message.id}
                className={cn(
                  'flex gap-3',
                  message.isAgent ? 'flex-row-reverse' : 'flex-row'
                )}
              >
                <Avatar className="h-8 w-8 flex-shrink-0">
                  <AvatarFallback className={message.isAgent ? 'bg-blue-600 text-white' : 'bg-gray-300'}>
                    {message.isAgent ? 'A' : getInitials(message.sender)}
                  </AvatarFallback>
                </Avatar>

                <div className={cn(
                  'max-w-[75%] rounded-lg p-3',
                  message.isAgent ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-900'
                )}>
                  <p className="text-sm">{message.content}</p>
                  <p className={cn(
                    'text-xs mt-1',
                    message.isAgent ? 'text-blue-100' : 'text-gray-500'
                  )}>
                    {formatTime(message.timestamp)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Action Buttons */}
        <div className="border-t p-3 bg-gray-50">
          <div className="flex gap-2 mb-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCreateTask}
              disabled={loadingTasks}
              className="flex-1"
            >
              {loadingTasks ? (
                <Loader2 className="animate-spin mr-2" size={14} />
              ) : (
                <ListChecks className="mr-2" size={14} />
              )}
              Create Task
            </Button>
            <Button variant="outline" size="sm" className="flex-1">
              <Phone className="mr-2" size={14} />
              Call
            </Button>
            <Button variant="outline" size="sm" className="flex-1">
              <Calendar className="mr-2" size={14} />
              Schedule
            </Button>
          </div>

          {/* Extracted Tasks */}
          {extractedTasks.length > 0 && (
            <Card className="mb-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span>Extracted Tasks ({extractedTasks.length})</span>
                  <X size={14} className="cursor-pointer" onClick={() => setExtractedTasks([])} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {extractedTasks.map(task => (
                    <div key={task.task_id} className="bg-gray-50 rounded p-2 text-xs">
                      <div className="flex items-start justify-between">
                        <p className="font-medium">{task.title}</p>
                        <Badge className={cn(
                          'text-xs',
                          task.priority === 'critical' && 'bg-red-500',
                          task.priority === 'high' && 'bg-orange-500'
                        )}>
                          {task.priority}
                        </Badge>
                      </div>
                      <p className="text-gray-600 mt-1">{task.description}</p>
                      <p className="text-gray-500 mt-1">Due: {task.due_date}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Compose Bar */}
        <div className="border-t p-4 bg-white">
          {replyAssistVisible && suggestedReplies.length > 0 && (
            <Card className="mb-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Sparkles size={14} />
                    AI Suggestions
                  </span>
                  <X
                    size={14}
                    className="cursor-pointer"
                    onClick={() => setReplyAssistVisible(false)}
                  />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="max-h-48">
                  <div className="space-y-2">
                    {suggestedReplies.map((reply, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setComposeMessage(reply.message)
                          setReplyAssistVisible(false)
                        }}
                        className="w-full text-left bg-blue-50 hover:bg-blue-100 rounded-lg p-2 transition-colors"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Badge variant="outline" className="text-xs">{reply.style}</Badge>
                        </div>
                        <p className="text-sm text-gray-700">{reply.message}</p>
                        <p className="text-xs text-gray-500 mt-1">{reply.rationale}</p>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          <div className="flex gap-2">
            <Textarea
              placeholder="Type your message..."
              value={composeMessage}
              onChange={(e) => setComposeMessage(e.target.value)}
              className="flex-1 min-h-[44px] max-h-32"
              rows={1}
            />
            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleAIAssist}
                disabled={loadingReply || !composeMessage}
              >
                {loadingReply ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Sparkles size={16} />
                )}
              </Button>
              <Button size="sm" disabled={!composeMessage}>
                <Send size={16} />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Follow-ups Screen
  function FollowupsScreen() {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-900 to-orange-700 text-white p-4">
          <div className="flex items-center gap-3">
            <Clock size={24} />
            <div>
              <h1 className="text-xl font-bold">Follow-up Queue</h1>
              <p className="text-xs text-orange-200">Stalled conversations</p>
            </div>
          </div>
        </div>

        {/* Follow-up List */}
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-3">
            {loadingFollowups ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin mr-2" />
                <span className="text-gray-600">Loading follow-ups...</span>
              </div>
            ) : followups.length === 0 ? (
              <div className="text-center py-12">
                <CheckCircle size={48} className="mx-auto text-green-500 mb-3" />
                <p className="text-gray-900 font-medium text-lg">All caught up!</p>
                <p className="text-gray-600 text-sm">No stalled conversations</p>
              </div>
            ) : (
              followups.map((followup, i) => (
                <Card key={i} className="border-l-4 border-l-orange-500">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold">Thread #{followup.thread_id.slice(-8)}</h3>
                        <Badge className="mt-1 bg-orange-100 text-orange-700">
                          {followup.days_since_last_message} days ago
                        </Badge>
                      </div>
                      <Badge className={cn(
                        followup.priority === 'high' && 'bg-red-500',
                        followup.priority === 'medium' && 'bg-yellow-500'
                      )}>
                        {followup.priority}
                      </Badge>
                    </div>

                    <p className="text-sm text-gray-600 mb-3">{followup.last_context}</p>

                    <Separator className="my-3" />

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-gray-700">Suggested Follow-ups:</p>
                      {followup.draft_messages.map((draft, j) => (
                        <div key={j} className="bg-blue-50 rounded-lg p-2">
                          <div className="flex items-center justify-between mb-1">
                            <Badge variant="outline" className="text-xs">{draft.approach}</Badge>
                            <span className="text-xs text-gray-500">{draft.tone}</span>
                          </div>
                          <p className="text-sm">{draft.message}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 mt-3">
                      <Button size="sm" className="flex-1 bg-blue-600">
                        <Send size={14} className="mr-2" />
                        Send Follow-up
                      </Button>
                      <Button size="sm" variant="outline">
                        <Phone size={14} className="mr-2" />
                        Call
                      </Button>
                      <Button size="sm" variant="outline">
                        <Clock size={14} className="mr-2" />
                        Snooze
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    )
  }

  // Search Screen
  function SearchScreen() {
    const searchResults = threads.filter(t =>
      t.contactName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.snippet.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-900 to-purple-700 text-white p-4">
          <div className="flex items-center gap-3 mb-4">
            <Search size={24} />
            <h1 className="text-xl font-bold">Search</h1>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
            <Input
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white"
            />
            <button className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <Mic size={18} className="text-gray-400" />
            </button>
          </div>
        </div>

        {/* Results */}
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-3">
            {!searchQuery ? (
              <div className="text-center py-12">
                <Search size={48} className="mx-auto text-gray-400 mb-3" />
                <p className="text-gray-600">Search conversations, contacts, or properties</p>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="text-center py-12">
                <AlertCircle size={48} className="mx-auto text-gray-400 mb-3" />
                <p className="text-gray-900 font-medium">No results found</p>
                <p className="text-gray-600 text-sm">Try a different search term</p>
              </div>
            ) : (
              searchResults.map(thread => (
                <ThreadCard
                  key={thread.id}
                  thread={thread}
                  onClick={() => {
                    setSelectedThread(thread)
                    setActiveScreen('inbox')
                  }}
                />
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    )
  }

  // Settings Screen
  function SettingsScreen() {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="bg-gradient-to-r from-gray-900 to-gray-700 text-white p-4">
          <div className="flex items-center gap-3">
            <Settings size={24} />
            <h1 className="text-xl font-bold">Settings</h1>
          </div>
        </div>

        {/* Settings List */}
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {/* FELIX Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Phone size={18} />
                  FELIX Call Agent
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Enable FELIX</p>
                    <p className="text-sm text-gray-600">Auto-answer missed calls</p>
                  </div>
                  <Switch checked={felixEnabled} onCheckedChange={setFelixEnabled} />
                </div>

                {felixEnabled && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                      <CheckCircle size={16} className="text-green-600 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-green-900">FELIX is Active</p>
                        <p className="text-xs text-green-700 mt-1">
                          All missed calls will be answered automatically. FELIX will qualify leads and capture showing requests.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Notifications */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Bell size={18} />
                  Notifications
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm">Hot leads</p>
                  <Switch defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm">Missed calls</p>
                  <Switch defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm">Follow-up reminders</p>
                  <Switch defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm">New messages</p>
                  <Switch />
                </div>
              </CardContent>
            </Card>

            {/* Agent Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles size={18} />
                  AI Agent Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Leads scored</span>
                  <span className="font-medium">156</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Summaries generated</span>
                  <span className="font-medium">89</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Spam blocked</span>
                  <span className="font-medium">43</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">FELIX calls handled</span>
                  <span className="font-medium">27</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Follow-ups sent</span>
                  <span className="font-medium">61</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </ScrollArea>
      </div>
    )
  }

  // Render active screen
  const renderScreen = () => {
    if (selectedThread) return <ThreadDetailScreen />

    switch (activeScreen) {
      case 'inbox': return <InboxScreen />
      case 'followups': return <FollowupsScreen />
      case 'search': return <SearchScreen />
      case 'settings': return <SettingsScreen />
      default: return <InboxScreen />
    }
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {renderScreen()}
      </div>

      {/* Bottom Navigation */}
      {!selectedThread && (
        <nav className="bg-white border-t shadow-lg">
          <div className="flex justify-around items-center h-16">
            {[
              { id: 'inbox', icon: Inbox, label: 'Inbox', badge: filteredThreads.filter(t => t.unreadCount > 0).length },
              { id: 'followups', icon: Clock, label: 'Follow-ups', badge: followups.length },
              { id: 'search', icon: Search, label: 'Search' },
              { id: 'settings', icon: Settings, label: 'Settings' }
            ].map(item => {
              const Icon = item.icon
              const isActive = activeScreen === item.id

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveScreen(item.id as any)}
                  className={cn(
                    'flex flex-col items-center justify-center flex-1 h-full relative',
                    isActive ? 'text-blue-600' : 'text-gray-600'
                  )}
                >
                  {item.badge && item.badge > 0 && (
                    <div className="absolute top-2 right-1/4 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                      {item.badge}
                    </div>
                  )}
                  <Icon size={24} />
                  <span className="text-xs mt-1">{item.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}
    </div>
  )
}
