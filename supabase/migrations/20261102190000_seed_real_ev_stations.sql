-- Seed real EV charging stations across India
INSERT INTO public.stations (name, location, latitude, longitude, total_slots, available_slots, charging_speed, current_load, price_per_unit, waiting_time, is_active) VALUES
-- Delhi NCR
('Tata Power EZ Charge - Connaught Place', 'Connaught Place, New Delhi', 28.6315, 77.2167, 6, 4, 'fast', 45, 12, 10, true),
('EESL Charging Hub - India Gate', 'India Gate, New Delhi', 28.6129, 77.2295, 8, 5, 'superfast', 60, 15, 15, true),
('Fortum Charge & Drive - Saket', 'Saket, New Delhi', 28.5244, 77.2090, 4, 2, 'fast', 55, 14, 20, true),
('ChargeZone - Noida Sector 18', 'Sector 18, Noida, UP', 28.5706, 77.3228, 6, 4, 'fast', 40, 11, 8, true),
('Tata Power - Gurugram Cyber Hub', 'DLF Cyber Hub, Gurugram', 28.4949, 77.0888, 10, 7, 'superfast', 35, 16, 5, true),
('BPCL EV Station - Dwarka', 'Dwarka Sector 21, New Delhi', 28.5573, 77.0560, 4, 3, 'standard', 30, 8, 12, true),
('Ather Grid - Rajouri Garden', 'Rajouri Garden, New Delhi', 28.6496, 77.1219, 4, 2, 'fast', 50, 13, 15, true),
('HP EV Station - Karol Bagh', 'Karol Bagh, New Delhi', 28.6519, 77.1905, 3, 1, 'standard', 70, 9, 25, true),
('Statiq - Greater Noida', 'Pari Chowk, Greater Noida', 28.4744, 77.5040, 6, 5, 'superfast', 25, 14, 5, true),
('IOCL Green Station - Faridabad', 'Faridabad Main Road, Haryana', 28.4089, 77.3178, 4, 3, 'fast', 35, 10, 10, true),

-- Mumbai
('Tata Power EZ Charge - BKC', 'Bandra Kurla Complex, Mumbai', 19.0596, 72.8656, 8, 5, 'superfast', 55, 18, 15, true),
('Fortum - Powai', 'Powai, Mumbai', 19.1176, 72.9060, 4, 3, 'fast', 40, 14, 10, true),
('ChargeZone - Andheri', 'Andheri West, Mumbai', 19.1364, 72.8296, 6, 4, 'fast', 50, 15, 12, true),
('EESL Hub - Navi Mumbai', 'Vashi, Navi Mumbai', 19.0771, 72.9986, 8, 6, 'superfast', 30, 16, 8, true),
('Ather Grid - Worli', 'Worli, Mumbai', 19.0096, 72.8179, 4, 2, 'fast', 65, 17, 20, true),
('BPCL EV - Thane', 'Thane West, Mumbai', 19.2183, 72.9781, 4, 3, 'standard', 35, 9, 10, true),

-- Bangalore
('Ather Grid HQ - Indiranagar', 'Indiranagar, Bangalore', 12.9784, 77.6408, 8, 6, 'superfast', 40, 14, 8, true),
('Tata Power - Whitefield', 'Whitefield, Bangalore', 12.9698, 77.7500, 6, 4, 'fast', 45, 12, 12, true),
('ChargeZone - Electronic City', 'Electronic City, Bangalore', 12.8456, 77.6603, 6, 5, 'fast', 35, 11, 6, true),
('Fortum - Koramangala', 'Koramangala, Bangalore', 12.9352, 77.6245, 4, 2, 'fast', 55, 15, 18, true),
('Shell Recharge - MG Road', 'MG Road, Bangalore', 12.9756, 77.6067, 6, 4, 'superfast', 50, 18, 10, true),
('Statiq - Hebbal', 'Hebbal, Bangalore', 13.0358, 77.5971, 4, 3, 'fast', 30, 12, 8, true),

-- Hyderabad
('Tata Power - HITEC City', 'HITEC City, Hyderabad', 17.4435, 78.3772, 8, 6, 'superfast', 40, 14, 8, true),
('ChargeZone - Gachibowli', 'Gachibowli, Hyderabad', 17.4401, 78.3489, 6, 4, 'fast', 45, 12, 10, true),
('Ather Grid - Jubilee Hills', 'Jubilee Hills, Hyderabad', 17.4325, 78.4073, 4, 3, 'fast', 35, 13, 8, true),
('EESL Station - Secunderabad', 'Secunderabad, Hyderabad', 17.4399, 78.4983, 6, 4, 'fast', 50, 11, 15, true),
('Fortum - Banjara Hills', 'Banjara Hills, Hyderabad', 17.4156, 78.4347, 4, 2, 'fast', 55, 16, 20, true),

-- Chennai
('Tata Power EZ Charge - T Nagar', 'T Nagar, Chennai', 13.0418, 80.2341, 6, 4, 'fast', 45, 12, 10, true),
('Ather Grid - OMR', 'Old Mahabalipuram Road, Chennai', 12.9165, 80.2270, 6, 5, 'superfast', 35, 14, 6, true),
('ChargeZone - Anna Nagar', 'Anna Nagar, Chennai', 13.0850, 80.2101, 4, 3, 'fast', 40, 11, 8, true),
('EESL - Guindy', 'Guindy, Chennai', 13.0067, 80.2206, 4, 2, 'standard', 50, 9, 15, true),
('Shell Recharge - Adyar', 'Adyar, Chennai', 13.0012, 80.2565, 6, 4, 'superfast', 30, 17, 8, true),

-- Pune
('Tata Power - Hinjawadi', 'Hinjawadi, Pune', 18.5913, 73.7389, 8, 6, 'superfast', 35, 14, 6, true),
('ChargeZone - Kharadi', 'Kharadi, Pune', 18.5527, 73.9413, 6, 4, 'fast', 40, 12, 10, true),
('Fortum - Koregaon Park', 'Koregaon Park, Pune', 18.5362, 73.8938, 4, 3, 'fast', 45, 15, 12, true),
('Ather Grid - FC Road', 'Fergusson College Road, Pune', 18.5272, 73.8399, 4, 2, 'fast', 50, 13, 18, true),
('BPCL EV - Wakad', 'Wakad, Pune', 18.5977, 73.7632, 4, 3, 'standard', 30, 8, 8, true),

-- Kolkata
('Tata Power - Salt Lake', 'Salt Lake City, Kolkata', 22.5807, 88.4131, 6, 4, 'fast', 35, 11, 8, true),
('EESL Hub - Park Street', 'Park Street, Kolkata', 22.5493, 88.3517, 4, 3, 'fast', 45, 12, 12, true),
('ChargeZone - New Town', 'New Town, Kolkata', 22.5958, 88.4796, 6, 5, 'superfast', 30, 14, 6, true),

-- Ahmedabad
('Tata Power - SG Highway', 'SG Highway, Ahmedabad', 23.0225, 72.5714, 6, 4, 'fast', 40, 11, 10, true),
('Ather Grid - Prahlad Nagar', 'Prahlad Nagar, Ahmedabad', 23.0139, 72.5133, 4, 3, 'fast', 35, 13, 8, true),
('ChargeZone - Gandhinagar', 'Gandhinagar, Gujarat', 23.2156, 72.6369, 8, 6, 'superfast', 25, 14, 5, true),

-- Jaipur
('Tata Power - MI Road', 'MI Road, Jaipur', 26.9124, 75.7873, 4, 3, 'fast', 35, 10, 8, true),
('EESL Station - Malviya Nagar', 'Malviya Nagar, Jaipur', 26.8603, 75.8063, 4, 2, 'standard', 45, 8, 15, true),
('ChargeZone - Mansarovar', 'Mansarovar, Jaipur', 26.8629, 75.7561, 6, 5, 'fast', 30, 11, 6, true),

-- Lucknow
('Tata Power - Hazratganj', 'Hazratganj, Lucknow', 26.8500, 80.9497, 4, 3, 'fast', 35, 10, 8, true),
('EESL - Gomti Nagar', 'Gomti Nagar, Lucknow', 26.8567, 80.9913, 6, 4, 'fast', 40, 11, 10, true),

-- Chandigarh
('Tata Power - Sector 17', 'Sector 17, Chandigarh', 30.7415, 76.7787, 6, 4, 'superfast', 30, 13, 6, true),
('EESL Station - IT Park', 'IT Park, Chandigarh', 30.7211, 76.7143, 4, 3, 'fast', 35, 11, 8, true),

-- Kochi
('Tata Power - Marine Drive', 'Marine Drive, Kochi', 9.9816, 76.2750, 4, 3, 'fast', 35, 12, 8, true),
('KSEB EV Station - Kakkanad', 'Kakkanad, Kochi', 10.0159, 76.3419, 6, 5, 'superfast', 25, 10, 5, true);

-- Also add station_owner role to enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'station_owner';
