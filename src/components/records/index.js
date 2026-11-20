// Building blocks shared by record modules (demos, support, newsletter, bookstore…)
export { default as OptionBadge, PriorityBadge } from './OptionBadge';
export { default as BrandBadge, brandColors, brandDot } from './BrandBadge';
export { default as StaffSelect } from './StaffSelect';
export { default as PersonCell, personName } from './PersonCell';
export { default as ContactCard } from './ContactCard';
export { default as ContactPicker, emptyContactValue, contactPayload, validateContactValue } from './ContactPicker';
export { default as RecordTimeline } from './RecordTimeline';
export { default as FilterChips } from './FilterChips';
export { ConversationThread, MessageComposer, defaultNextStatus, replyAllCc } from './Conversation';
export { default as EmailListInput } from './EmailListInput';
export { default as Attachments, formatBytes } from './Attachments';
export { default as MembersPicker, customersFromRecord, membersFromBooking, membersPayload, validateMembers, memberEmails } from './MembersPicker';
