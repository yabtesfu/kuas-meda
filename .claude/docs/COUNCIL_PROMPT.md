# Kuas Meda LLM Council Prompt

Consult the council before implementing.

We are building Kuas Meda, a role-based football field booking and player-matching platform for Addis Ababa.

The current goal is to design and implement the relationship between Admin, Field Operator, and Player, including dashboards, permissions, database ownership rules, and route protection.

Project stack:
Next.js App Router
TypeScript
Tailwind CSS
Supabase Auth
Supabase PostgreSQL
Supabase RLS
Vercel

Please review the architecture from the perspective of:
1. Security
2. Scalability
3. User experience
4. Database relationships
5. Role-based authorization
6. Admin dashboard functionality
7. Field operator workflow
8. Player workflow
9. MVP simplicity

Main relationship:
Admin owns the platform.
Field operator manages assigned fields.
Player uses the platform to find fields, create groups, join matches, rate, and report.

Admin functions:
Manage all users
Manage all fields
Assign fields to operators
Approve or suspend operators
Monitor all bookings
Review and resolve reports
View platform activity
Manage admin profile and security

Field operator functions:
View assigned fields
Update assigned field information
Create available slots
Block unavailable slots
View daily schedule
Approve or cancel bookings for assigned fields
View booking and payment status
View reports related to assigned fields

Player functions:
Browse fields
Filter fields by location, size, price, rating, and availability
View field details
Create groups
Apply to open groups
Accept or reject applications for groups they created
View own bookings
View own applications
Rate players after matches
Create reports
Edit own profile

Security rules:
Public signup only allows player and field_operator.
Admin role is never selectable from signup.
Admin role must be manually assigned.
Wrong roles must be redirected away from restricted dashboards.
Use server-side checks.
Use RLS policies.
Admin should have 15 minute idle timeout.
Field operator should have stricter session than player.
Player can have normal session.

Database ownership:
profiles.id references auth.users.id
fields.operator_id references profiles.id
field_slots.field_id references fields.id
groups.created_by references profiles.id
groups.field_id references fields.id
groups.slot_id references field_slots.id
bookings.group_id references groups.id
bookings.field_id references fields.id
bookings.slot_id references field_slots.id
reports can link to player, field, booking, group, or operator

Question for council:
What is the best simple but secure MVP architecture for these roles, dashboards, permissions, and Supabase RLS policies?

Return:
1. Recommended route structure
2. Recommended permission model
3. Database relationship concerns
4. Security risks
5. MVP implementation order
6. What to avoid
7. Final implementation checklist