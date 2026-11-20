import { combineReducers } from '@reduxjs/toolkit';
import auth from './pagesSlices/authSlice';
import meta from './pagesSlices/metaSlice';
import users from './pagesSlices/userSlice';
import roles from './pagesSlices/roleSlice';
import activity from './pagesSlices/activitySlice';
import staff from './pagesSlices/staffSlice';
import bookings from './pagesSlices/bookingSlice';
import support from './pagesSlices/supportSlice';
import newsletter from './pagesSlices/newsletterSlice';
import books from './pagesSlices/bookSlice';
import articles from './pagesSlices/articleSlice';
import inquiries from './pagesSlices/inquirySlice';
import orders from './pagesSlices/orderSlice';
import products from './pagesSlices/productSlice';
import deals from './pagesSlices/dealSlice';
import leads from './pagesSlices/leadSlice';
import notifications from './pagesSlices/notificationSlice';

// Register each module's slice here.
const rootReducer = combineReducers({
  auth,
  meta,
  users,
  roles,
  activity,
  staff,
  bookings,
  support,
  newsletter,
  books,
  articles,
  inquiries,
  orders,
  products,
  deals,
  leads,
  notifications,
});

export default rootReducer;
