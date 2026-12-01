"use client";import{useEffect}from"react";export function RecurringRunner(){useEffect(()=>{fetch("/api/recurring/run",{method:"POST"}).catch(()=>{});},[]);return null;}
