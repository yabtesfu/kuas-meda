# Admin Dashboard Plan

The admin dashboard is the control center of Kuas Meda.

It should help admins manage fields, operators, bookings, reports, users, and platform activity.

## Admin Routes

- /dashboard/admin
- /dashboard/admin/fields
- /dashboard/admin/operators
- /dashboard/admin/bookings
- /dashboard/admin/reports
- /dashboard/admin/users
- /dashboard/admin/profile
- /dashboard/admin/settings

## Admin Sidebar

Sidebar links:
- Overview
- Fields
- Operators
- Bookings
- Reports
- Users
- Profile
- Settings

## Admin Overview

The overview page should show:
- Total fields
- Active fields
- Pending field assignments
- Total operators
- Bookings today
- Pending bookings
- Open reports
- Revenue this month
- Recent activity
- Top fields
- Pending admin actions

## Fields Page

Admin can:
- View all fields
- Add fields
- Edit fields
- Activate or deactivate fields
- Assign fields to operators
- View field bookings
- View field reports

Field data:
- Field name
- Sub-city
- Field size
- Surface
- Price per hour
- Assigned operator
- Status
- Open slots
- Occupancy rate
- Revenue

## Operators Page

Admin can:
- View all operators
- Approve pending operators
- Reject pending operators
- Assign operators to fields
- Unassign operators from fields
- Suspend operators
- Reactivate operators
- View operator performance

Operator data:
- Name
- Business name
- Email
- Phone
- Status
- Assigned fields
- Bookings this month
- Revenue handled
- Rating
- Last active

## Bookings Page

Admin can:
- View all bookings
- Filter bookings
- Approve bookings
- Cancel bookings
- Mark bookings as completed
- Mark bookings as no-show
- Update payment status
- View daily schedule

Booking statuses:
- Pending
- Approved
- Cancelled
- Completed
- No-show

Payment statuses:
- Unpaid
- Partially paid
- Paid
- Refunded

## Reports Page

Admin can:
- View reports
- Filter reports
- Open report details
- Mark reports as in review
- Resolve reports
- Dismiss reports
- Add admin notes
- Open related booking, field, user, or group

Report types:
- Player behavior
- No-show
- Payment issue
- Booking dispute
- Field condition
- Operator issue
- Safety concern
- Abuse or harassment
- Other

Severity levels:
- Low
- Medium
- High
- Critical

Report statuses:
- Open
- In review
- Resolved
- Dismissed

## Admin Profile

Admin profile should focus on:
- Identity
- Role
- Permissions
- Security
- Session timeout
- MFA placeholder
- Recent admin activity
- Logout
- Sign out all devices placeholder

Admin profile should not look like a player profile.